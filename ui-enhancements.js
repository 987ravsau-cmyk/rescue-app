// UI Enhancements for FoodRescue App

// Global variable for the map
let rescueMap;

document.addEventListener('DOMContentLoaded', () => {
  // Add fade-in animation to hero section elements
  const heroElements = document.querySelectorAll('.hero-content, .hero-image');
  heroElements.forEach((el, index) => {
    el.style.animationDelay = `${index * 0.2}s`;
  });
  
  // Add hover effects to interactive elements
  const interactiveElements = document.querySelectorAll('.stat-card, .step, .feature-card');
  interactiveElements.forEach(el => {
    el.addEventListener('mouseenter', () => {
      el.style.transform = 'translateY(-5px)';
    });
    
    el.addEventListener('mouseleave', () => {
      el.style.transform = 'translateY(0)';
    });
  });
  
  // Dark mode handling is now centralized in index.html to prevent conflicts
  
  // Add profile/dashboard link for authenticated users
  const isAuthenticated = localStorage.getItem('foodrescue_token');
  if (isAuthenticated) {
    const actionsArea = document.getElementById('authArea');
    if (actionsArea) {
      const profileLink = document.createElement('a');
      profileLink.href = '/dashboard.html';
      profileLink.className = 'btn ghost';
      profileLink.innerHTML = '<i class="fas fa-user-circle"></i> Dashboard';
      profileLink.style.marginRight = '0.5rem';
      actionsArea.insertBefore(profileLink, actionsArea.firstChild);
    }
  }
  
  // Add smooth scrolling for anchor links
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
      e.preventDefault();
      const target = document.querySelector(this.getAttribute('href'));
      if (target) {
        target.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      }
    });
  });
  
  // Add accessibility improvements
  const clickableElements = document.querySelectorAll('[role="button"]');
  clickableElements.forEach(element => {
    element.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        element.click();
      }
    });
  });
  
  // Initialize map if the element exists
  initRescueMap();
});

// Function to initialize carousel/slider
function initCarousel() {
  const carousel = document.querySelector('.carousel');
  if (!carousel) return;
  
  const slides = carousel.querySelectorAll('.carousel-slide');
  const prevBtn = carousel.querySelector('.carousel-prev');
  const nextBtn = carousel.querySelector('.carousel-next');
  let currentIndex = 0;
  
  function showSlide(index) {
    if (index < 0) index = slides.length - 1;
    if (index >= slides.length) index = 0;
    
    carousel.querySelector('.carousel-container').style.transform = `translateX(-${index * 100}%)`;
    currentIndex = index;
  }
  
  if (prevBtn) {
    prevBtn.addEventListener('click', () => showSlide(currentIndex - 1));
  }
  
  if (nextBtn) {
    nextBtn.addEventListener('click', () => showSlide(currentIndex + 1));
  }
  
  // Auto-rotate every 5 seconds
  setInterval(() => {
    showSlide(currentIndex + 1);
  }, 5000);
}

// Function to initialize the rescue map
function initRescueMap() {
  const mapContainer = document.getElementById('rescuesMap');
  const mapPlaceholder = document.getElementById('mapPlaceholder');
  const mapStatus = document.getElementById('mapStatus');
  
  if (!mapContainer || !mapPlaceholder) return;
  
  // Check if Google Maps is available
  if (typeof google === 'undefined' || !google.maps) {
    mapStatus.innerHTML = 'Map integration coming soon. Google Maps API key required for full functionality.';
    return;
  }
  
  try {
    // Show loading state
    if (mapStatus) {
      mapStatus.innerHTML = 'Initializing map...';
    }
    
    // Initialize map with Toronto as default center
    const mapOptions = {
      center: { lat: 43.6532, lng: -79.3832 }, // Toronto coordinates
      zoom: 10,
      styles: [
        {
          "featureType": "administrative",
          "elementType": "labels.text.fill",
          "stylers": [{"color": "#444444"}]
        },
        {
          "featureType": "landscape",
          "elementType": "all",
          "stylers": [{"color": "#f2f2f2"}]
        },
        {
          "featureType": "poi",
          "elementType": "all",
          "stylers": [{"visibility": "off"}]
        },
        {
          "featureType": "road",
          "elementType": "all",
          "stylers": [{"saturation": -100}, {"lightness": 45}]
        },
        {
          "featureType": "road.highway",
          "elementType": "all",
          "stylers": [{"visibility": "simplified"}]
        },
        {
          "featureType": "road.arterial",
          "elementType": "labels.icon",
          "stylers": [{"visibility": "off"}]
        },
        {
          "featureType": "transit",
          "elementType": "all",
          "stylers": [{"visibility": "off"}]
        },
        {
          "featureType": "water",
          "elementType": "all",
          "stylers": [{"color": "#46bcec"}, {"visibility": "on"}]
        }
      ]
    };
    
    rescueMap = new google.maps.Map(mapContainer, mapOptions);
    
    // Hide placeholder and show map
    mapPlaceholder.style.display = 'none';
    mapContainer.style.display = 'block';
    
    // Add rescue markers from API
    addRescueMarkers();
    
  } catch (error) {
    console.error('Error initializing map:', error);
    if (mapStatus) {
      mapStatus.innerHTML = 'Error loading map. Please try again later.';
    }
    
    // Show placeholder as fallback
    if (mapPlaceholder) {
      mapPlaceholder.style.display = 'block';
    }
    if (mapContainer) {
      mapContainer.style.display = 'none';
    }
  }
}

// Function to fetch and add rescue markers from API
async function addRescueMarkers() {
  if (!rescueMap) return;
  
  try {
    // Show loading state
    const mapStatus = document.getElementById('mapStatus');
    if (mapStatus) {
      mapStatus.innerHTML = 'Loading rescue data...';
    }
    
    // Fetch rescued foods with geolocation data
    const response = await fetch('/api/foods/rescued-map-data');
    if (!response.ok) {
      throw new Error('Failed to fetch rescue data');
    }
    
    const data = await response.json();
    
    if (!data.ok || !data.rescuedFoods || data.rescuedFoods.length === 0) {
      if (mapStatus) {
        mapStatus.innerHTML = 'No rescue data available yet.';
      }
      // Add sample markers as fallback
      addSampleRescueMarkers();
      return;
    }
    
    // Hide placeholder if it exists
    const mapPlaceholder = document.getElementById('mapPlaceholder');
    if (mapPlaceholder) {
      mapPlaceholder.style.display = 'none';
    }
    
    // Show map container
    const mapContainer = document.getElementById('rescuesMap');
    if (mapContainer) {
      mapContainer.style.display = 'block';
    }
    
    // Add markers to the map
    data.rescuedFoods.forEach(rescue => {
      const marker = new google.maps.Marker({
        position: { lat: parseFloat(rescue.latitude), lng: parseFloat(rescue.longitude) },
        map: rescueMap,
        title: `${rescue.title} - ${rescue.organization_name || rescue.claimed_by}`,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: "#16A34A", // Green color for successful rescues
          fillOpacity: 1,
          strokeColor: "#FFFFFF",
          strokeWeight: 2
        }
      });
      
      // Add info window
      const infoWindow = new google.maps.InfoWindow({
        content: `
          <div>
            <h4>${rescue.title}</h4>
            <p><strong>Restaurant:</strong> ${rescue.restaurant_name || rescue.restaurant_email}</p>
            <p><strong>Organization:</strong> ${rescue.organization_name || rescue.claimed_by}</p>
            <p><strong>Claimed:</strong> ${new Date(rescue.claimed_at).toLocaleDateString()}</p>
            ${rescue.quantity ? `<p><strong>Quantity:</strong> ${rescue.quantity}</p>` : ''}
          </div>
        `
      });
      
      // Add click event to show info window
      marker.addListener('click', () => {
        infoWindow.open(rescueMap, marker);
      });
    });
    
    if (mapStatus) {
      mapStatus.innerHTML = '';
    }
  } catch (error) {
    console.error('Error loading rescue data:', error);
    if (mapStatus) {
      mapStatus.innerHTML = 'Error loading rescue data. Showing sample data instead.';
    }
    // Add sample markers as fallback
    addSampleRescueMarkers();
  }
}

// Function to add sample rescue markers (fallback)
function addSampleRescueMarkers() {
  if (!rescueMap) return;
  
  // Sample rescue data
  const sampleRescues = [
    {
      position: { lat: 43.6532, lng: -79.3832 },
      title: "Downtown Food Rescue",
      organization: "City Food Bank",
      food: "Fresh Vegetables"
    },
    {
      position: { lat: 43.6426, lng: -79.3871 },
      title: "Harbourfront Rescue",
      organization: "Harbourfront Community",
      food: "Bakery Items"
    },
    {
      position: { lat: 43.6729, lng: -79.3694 },
      title: "North York Rescue",
      organization: "North York Food Pantry",
      food: "Prepared Meals"
    },
    {
      position: { lat: 43.6357, lng: -79.4356 },
      title: "West End Rescue",
      organization: "West End Community Center",
      food: "Fruits & Vegetables"
    }
  ];
  
  // Add markers to the map
  sampleRescues.forEach(rescue => {
    const marker = new google.maps.Marker({
      position: rescue.position,
      map: rescueMap,
      title: `${rescue.title} - ${rescue.food}`,
      icon: {
        path: google.maps.SymbolPath.CIRCLE,
        scale: 8,
        fillColor: "#16A34A", // Green color for successful rescues
        fillOpacity: 1,
        strokeColor: "#FFFFFF",
        strokeWeight: 2
      }
    });
    
    // Add info window
    const infoWindow = new google.maps.InfoWindow({
      content: `
        <div>
          <h4>${rescue.title}</h4>
          <p><strong>Organization:</strong> ${rescue.organization}</p>
          <p><strong>Food:</strong> ${rescue.food}</p>
        </div>
      `
    });
    
    // Add click event to show info window
    marker.addListener('click', () => {
      infoWindow.open(rescueMap, marker);
    });
  });
}

// Function to simulate map loading
function initMap() {
  // This function is called by Google Maps API when loaded
  initRescueMap();
}

// Initialize all enhancements when page loads
window.addEventListener('load', () => {
  initCarousel();
});