// ==============================================
// Personal Productivity Dashboard
// ==============================================

class Dashboard {
  constructor() {
    this.kpis = [];
    this.notes = '';
    this.theme = 'dark';
    this.selectedRegion = 'Greater Accra';
    this.userLocation = null;
    this.ghanaRegions = [
      { name: 'Greater Accra', latitude: 5.6037, longitude: -0.1870 },
      { name: 'Ashanti', latitude: 6.6690, longitude: -1.6244 },
      { name: 'Eastern', latitude: 6.9480, longitude: -0.1991 },
      { name: 'Volta', latitude: 6.6000, longitude: 0.4833 },
      { name: 'Western', latitude: 5.1171, longitude: -2.1004 },
      { name: 'Central', latitude: 5.1038, longitude: -1.2471 },
      { name: 'Northern', latitude: 9.4062, longitude: -0.8393 },
      { name: 'Upper East', latitude: 10.6833, longitude: -0.2500 },
      { name: 'Upper West', latitude: 10.0424, longitude: -2.5015 },
      { name: 'North East', latitude: 9.9000, longitude: -0.8300 },
      { name: 'Savannah', latitude: 9.6240, longitude: -1.0775 },
      { name: 'Bono', latitude: 7.7500, longitude: -2.3000 },
      { name: 'Bono East', latitude: 7.8333, longitude: -1.9833 },
      { name: 'Ahafo', latitude: 7.5670, longitude: -2.8500 },
      { name: 'Oti', latitude: 7.5000, longitude: 0.6667 },
      { name: 'Western North', latitude: 6.5000, longitude: -2.0167 }
    ];
    this.init();
  }

  init() {
    this.loadFromStorage();
    this.setupEventListeners();
    this.renderRegionSelector();
    this.updateDateTime();
    this.fetchWeather(null, this.userLocation);
    this.fetchQuote();
    this.renderKPIs();
    this.renderWeeklyStats();
    
    // Auto-update datetime every minute
    setInterval(() => this.updateDateTime(), 60000);
    
    // Auto-save notes every 2 seconds if changed
    let noteTimeout;
    document.getElementById('notepad').addEventListener('input', (e) => {
      clearTimeout(noteTimeout);
      document.getElementById('noteSaveStatus').textContent = 'Saving...';
      noteTimeout = setTimeout(() => {
        this.notes = e.target.value;
        this.saveToStorage();
        document.getElementById('noteSaveStatus').textContent = 'Saved ✓';
        setTimeout(() => {
          document.getElementById('noteSaveStatus').textContent = 'Auto-saving enabled';
        }, 2000);
      }, 500);
    });
  }

  setupEventListeners() {
    // KPI Modal
    const modal = document.getElementById('kpiModal');
    const addBtn = document.getElementById('addKpiBtn');
    const saveBtn = document.getElementById('kpiSave');
    const cancelBtn = document.getElementById('kpiCancel');
    const input = document.getElementById('kpiInput');

    addBtn.addEventListener('click', () => {
      modal.classList.remove('hidden');
      input.focus();
    });

    saveBtn.addEventListener('click', () => this.addKPI(input));
    cancelBtn.addEventListener('click', () => modal.classList.add('hidden'));
    
    input.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') this.addKPI(input);
    });

    // Clear notes
    document.getElementById('clearNotesBtn').addEventListener('click', () => {
      if (confirm('Clear all notes? This cannot be undone.')) {
        this.notes = '';
        document.getElementById('notepad').value = '';
        this.saveToStorage();
      }
    });

    // Theme toggle
    document.getElementById('themeToggle').addEventListener('click', () => {
      this.toggleTheme();
    });

    // Refresh weather
    document.getElementById('refreshWeather').addEventListener('click', () => {
      this.fetchWeather();
    });

    // Region selection
    document.getElementById('regionSelect').addEventListener('change', (e) => {
      this.selectedRegion = e.target.value;
      this.userLocation = null;
      this.saveToStorage();
      this.fetchWeather();
    });

    // Detect browser location
    document.getElementById('detectLocationBtn').addEventListener('click', () => {
      this.detectLocation();
    });
  }

  addKPI(input) {
    const value = input.value.trim();
    if (!value) return;

    const kpi = {
      id: Date.now(),
      name: value,
      completed: false,
      date: new Date().toISOString().split('T')[0],
      streak: 0
    };

    this.kpis.push(kpi);
    this.saveToStorage();
    this.renderKPIs();
    
    input.value = '';
    document.getElementById('kpiModal').classList.add('hidden');
  }

  toggleKPI(id) {
    const kpi = this.kpis.find(k => k.id === id);
    if (kpi) {
      kpi.completed = !kpi.completed;
      if (kpi.completed) {
        kpi.streak = (kpi.streak || 0) + 1;
      }
      this.saveToStorage();
      this.renderKPIs();
    }
  }

  deleteKPI(id) {
    this.kpis = this.kpis.filter(k => k.id !== id);
    this.saveToStorage();
    this.renderKPIs();
  }

  renderRegionSelector() {
    const select = document.getElementById('regionSelect');
    if (!select) return;
    select.innerHTML = '';

    this.ghanaRegions.forEach(region => {
      const option = document.createElement('option');
      option.value = region.name;
      option.textContent = region.name;
      if (region.name === this.selectedRegion) {
        option.selected = true;
      }
      select.appendChild(option);
    });
  }

  detectLocation() {
    const weatherContent = document.getElementById('weatherContent');
    if (!navigator.geolocation) {
      weatherContent.innerHTML = `
        <div class="text-center py-3 sm:py-4">
          <p class="text-xs sm:text-sm text-gray-400">Location detection is not supported.</p>
        </div>
      `;
      return;
    }

    weatherContent.innerHTML = `
      <div class="text-center py-3 sm:py-4 text-gray-400">Detecting your location...</div>
    `;

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        this.userLocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        };
        this.saveToStorage();
        await this.fetchWeather(null, this.userLocation);
      },
      (error) => {
        console.error('Geolocation error:', error);
        weatherContent.innerHTML = `
          <div class="text-center py-3 sm:py-4">
            <p class="text-xs sm:text-sm text-gray-400">Unable to detect location. Please select a region.</p>
          </div>
        `;
      },
      { timeout: 8000 }
    );
  }

  renderKPIs() {
    const grid = document.getElementById('kpiGrid');
    grid.innerHTML = '';

    if (this.kpis.length === 0) {
      grid.innerHTML = '<div class="col-span-full text-center py-8 sm:py-12 text-gray-500 text-sm sm:text-base">No habits yet. Add one to get started! 🚀</div>';
      return;
    }

    this.kpis.forEach(kpi => {
      const card = document.createElement('div');
      card.className = `kpi-card animate-slide-up ${kpi.completed ? 'completed' : ''}`;
      card.innerHTML = `
        <div class="relative z-10 flex flex-col gap-2">
          <h3 class="font-medium text-xs sm:text-sm mb-2 truncate-2 leading-tight">${kpi.name}</h3>
          <div class="flex items-center justify-between mb-2 gap-2">
            <span class="text-xs text-gray-400 whitespace-nowrap">Streak: <strong class="text-cyan-300">${kpi.streak || 0}</strong></span>
            <button class="text-xs px-2 py-1 bg-red-500/20 hover:bg-red-500/30 text-red-300 rounded transition-colors border border-red-500/30 whitespace-nowrap flex-shrink-0" onclick="dashboard.deleteKPI(${kpi.id})">Delete</button>
          </div>
          <div class="w-full h-5 sm:h-6 bg-white/10 rounded-full overflow-hidden cursor-pointer" onclick="dashboard.toggleKPI(${kpi.id})">
            <div class="h-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all duration-300" style="width: ${kpi.completed ? '100%' : '0%'}"></div>
          </div>
          <p class="text-xs text-gray-400 text-center mt-1">${kpi.completed ? '✓ Completed Today' : 'Not started'}</p>
        </div>
      `;
      grid.appendChild(card);
    });
  }

  async fetchWeather(regionName, coords) {
    const weatherContent = document.getElementById('weatherContent');
    try {
      // Using Open-Meteo (free, no API key needed)
      let latitude;
      let longitude;
      let displayLocation = 'Ghana';

      if (coords) {
        latitude = coords.latitude;
        longitude = coords.longitude;
        displayLocation = 'Your location';
      } else {
        const selected = this.ghanaRegions.find(r => r.name === (regionName || this.selectedRegion));
        const region = selected || this.ghanaRegions[0];
        latitude = region.latitude;
        longitude = region.longitude;
        displayLocation = `${region.name}, Ghana`;
      }

      const weatherResponse = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code,wind_speed_10m&timezone=auto`
      );
      const weatherData = await weatherResponse.json();
      const current = weatherData.current;

      const weatherCode = current.weather_code;
      const weatherDescription = this.getWeatherEmoji(weatherCode);

      weatherContent.innerHTML = `
        <div class="text-2xl sm:text-3xl mb-1 text-gray-200">${weatherDescription}</div>
        <div class="text-3xl sm:text-4xl font-extrabold">${Math.round(current.temperature_2m)}°</div>
        <div class="text-xs sm:text-sm text-gray-400 mt-1">${displayLocation}</div>
        <div class="text-xs text-gray-500 mt-2">Wind: ${Math.round(current.wind_speed_10m)} km/h</div>
      `;
    } catch (error) {
      console.error('Weather error:', error);
      weatherContent.innerHTML = `
        <div class="text-center py-3 sm:py-4">
          <p class="text-xs sm:text-sm text-gray-400">Unable to load weather</p>
          <p class="text-xs text-gray-500 mt-1">Check your connection</p>
        </div>
      `;
    }
  }

  getWeatherEmoji(code) {
    // WMO weather codes
    if (code === 0) return '☀️ Clear';
    if (code === 1 || code === 2) return '🌤️ Partly Cloudy';
    if (code === 3) return '☁️ Cloudy';
    if (code === 45 || code === 48) return '🌫️ Foggy';
    if (code >= 51 && code <= 67) return '🌧️ Drizzle';
    if (code >= 71 && code <= 85) return '❄️ Snow';
    if (code === 80 || code === 81 || code === 82) return '🌧️ Rain';
    if (code === 80 || code === 81 || code === 82) return '⛈️ Thunderstorm';
    return '🌦️ Changed';
  }

  async fetchQuote() {
    const quoteContent = document.getElementById('quoteContent');
    try {
      const response = await fetch('https://api.quotable.io/random');
      const data = await response.json();
      
      quoteContent.innerHTML = `
        <blockquote class="text-lg sm:text-2xl italic leading-relaxed text-gray-100 font-semibold">
          "${data.content}"
        </blockquote>
        <p class="text-xs sm:text-sm text-gray-500 mt-2">— ${data.author.replace(', type.fit', '')}</p>
      `;
    } catch (error) {
      console.error('Quote error:', error);
      
      // Fallback quotes
      const fallbackQuotes = [
        { text: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
        { text: "Progress is progress, no matter how small.", author: "Unknown" },
        { text: "You don't have to see the whole staircase, just take the first step.", author: "Martin Luther King Jr." },
        { text: "Success is the sum of small efforts repeated day in and day out.", author: "Robert Collier" },
        { text: "Your future self will thank you for the work you do today.", author: "Unknown" }
      ];
      
      const quote = fallbackQuotes[Math.floor(Math.random() * fallbackQuotes.length)];
      quoteContent.innerHTML = `
        <blockquote class="text-lg sm:text-2xl italic leading-relaxed text-gray-100 font-semibold">
          "${quote.text}"
        </blockquote>
        <p class="text-xs sm:text-sm text-gray-500 mt-2">— ${quote.author}</p>
      `;
    }
  }

  renderWeeklyStats() {
    const weeklyStats = document.getElementById('weeklyStats');
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const today = new Date();
    
    weeklyStats.innerHTML = '';
    days.forEach((day, idx) => {
      const date = new Date(today);
      date.setDate(date.getDate() - (today.getDay() - 1) + idx);
      const dateStr = date.toISOString().split('T')[0];
      
      const completedToday = this.kpis.filter(k => k.date === dateStr && k.completed).length;
      const totalToday = this.kpis.filter(k => k.date === dateStr).length;
      const percentage = totalToday > 0 ? (completedToday / totalToday) * 100 : 0;
      
      const dayBox = document.createElement('div');
      dayBox.className = `day-box ${percentage === 100 && totalToday > 0 ? 'active' : ''}`;
      dayBox.innerHTML = `
        <span class="text-xs font-medium text-gray-400 leading-tight">${day}</span>
        <span class="text-sm sm:text-base font-bold text-cyan-300">${Math.round(percentage)}%</span>
        <span class="text-xs text-gray-500">${completedToday}/${totalToday || 0}</span>
      `;
      weeklyStats.appendChild(dayBox);
    });
  }

  updateDateTime() {
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    document.getElementById('currentDate').textContent = dateStr;

    // Update greeting based on time
    const hour = now.getHours();
    let greeting = 'Good morning';
    if (hour >= 12 && hour < 18) greeting = 'Good afternoon';
    else if (hour >= 18) greeting = 'Good evening';
    
    document.getElementById('greeting').textContent = greeting;
  }

  toggleTheme() {
    this.theme = this.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', this.theme);
    this.saveToStorage();
  }

  saveToStorage() {
    const data = {
      kpis: this.kpis,
      notes: this.notes,
      theme: this.theme,
      selectedRegion: this.selectedRegion,
      userLocation: this.userLocation
    };
    localStorage.setItem('dashboard-data', JSON.stringify(data));
  }

  loadFromStorage() {
    const stored = localStorage.getItem('dashboard-data');
    if (stored) {
      const data = JSON.parse(stored);
      this.kpis = data.kpis || [];
      this.notes = data.notes || '';
      this.theme = data.theme || 'dark';
      this.selectedRegion = data.selectedRegion || this.selectedRegion;
      this.userLocation = data.userLocation || null;
      
      // Load notes into textarea
      document.getElementById('notepad').value = this.notes;
    }
  }
}

// Initialize dashboard when DOM is ready
let dashboard;
document.addEventListener('DOMContentLoaded', () => {
  dashboard = new Dashboard();
});
