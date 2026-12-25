// Function to detect mobile devices
function isMobile() {
    return window.innerWidth <= 768 || 
           navigator.userAgent.match(/Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i);
}

// Function to get particle configuration based on device
function getParticleConfig() {
    const isMobileDevice = isMobile();
    
    return {
        "particles": {
            "number": {
                "value": isMobileDevice ? 150 : 300,
                "density": {
                    "enable": true,
                    "value_area": isMobileDevice ? 300 : 500
                }
            },
            "color": {
                "value": ['#FFE792',
                    '#118811',
                    '#E6DB74',
                    '#AE81FF',
                    '#F92672',
                    '#66D9EF',
                    '#A6E22E',
                    '#FD971F',
                    '#F83333',
                    '#D02000',
                    '#DDB700'
                ]
            },
            "opacity": {
                "value": 1.0,
                "random": false
            },
            "size": {
                "value": 10,
                "random": true
            },
            "line_linked": {
                "enable": true,
                "distance": isMobileDevice ? 100 : 120,
                "color": "#ffffff",
                "opacity": 0.75,
                "width": 0.75
            },
            "move": {
                "enable": true,
                "speed": isMobileDevice ? 1 : 2,
                "direction": "none",
                "random": true,
                "straight": false,
                "out_mode": "snake",
                "attract": {
                    "enable": true,
                    "rotateX": 600,
                    "rotateY": 1200
                }
            }
        },
        "interactivity": {
            "detect_on": "canvas",
            "events": {
                "onhover": {
                    "enable": true,
                    "mode": "grab"
                },
                "onclick": {
                    "enable": true,
                    "mode": "push"
                },
                "resize": false
            },
            "modes": {
                "grab": {
                    "distance": isMobileDevice ? 150 : 200,
                    "line_linked": {
                        "opacity": 0.7
                    }
                },
                "push": {
                    "particles_nb": isMobileDevice ? 2 : 4
                },
                "repulse": {
                    "distance": isMobileDevice ? 70 : 100,
                    "duration": 0.4
                }
            }
        },
        "retina_detect": true
    };
}

// A saved choice wins. Without one, particles run unless reduced motion is requested.
const savedParticleChoice = readParticlePreference();
let particlesEnabled = savedParticleChoice === null
    ? !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : savedParticleChoice !== 'off';

// Without WebGL nothing is started and the toggle stays hidden
const particlesSupported = typeof window.particlesJS === 'function'
    && document.createElement('canvas').getContext('webgl') !== null;

// Pending start after page load or a resize. destroyParticles() cancels it.
let startTimer = null;

// The browser may deny storage. The choice then lasts until the page is closed.
function readParticlePreference() {
    try {
        return localStorage.getItem('particles');
    } catch (error) {
        return null;
    }
}

function saveParticlePreference() {
    try {
        localStorage.setItem('particles', particlesEnabled ? 'on' : 'off');
    } catch (error) {
        // Storage denied, see above
    }
}

// Function to initialize particles, replacing any that are running
function initParticles() {
    destroyParticles();
    if (!window.particlesJS('particles-js', getParticleConfig())) {
        document.getElementById('toggle-particles').hidden = true;
        return;
    }

    // Fade in particles after initialization
    const particlesContainer = document.getElementById('particles-js');
    if (particlesContainer) {
        setTimeout(() => {
            particlesContainer.style.opacity = '1';
        }, 100);
    }
}

// Load particles asynchronously and fade them in
if (particlesEnabled && particlesSupported) {
    startTimer = setTimeout(initParticles, 100);
}

// Function to destroy particles
function destroyParticles() {
    clearTimeout(startTimer);

    // Use the destroy method of the WebGLParticles instance if available
    if (window.webglParticles && typeof window.webglParticles.destroy === 'function') {
        window.webglParticles.destroy();
    } else {
        // Fallback to clearing the container
        const particlesContainer = document.getElementById('particles-js');
        if (particlesContainer) {
            particlesContainer.innerHTML = '';
        }
    }
    
    // Clear the global reference
    window.webglParticles = null;
}

// Show the label that matches the state. Both labels are in the HTML, so they get translated there.
function updateToggleButton() {
    document.getElementById('particles-disable-label').hidden = !particlesEnabled;
    document.getElementById('particles-enable-label').hidden = particlesEnabled;
}

// Translate the page. Any failure keeps the English HTML.
document.addEventListener('DOMContentLoaded', async function() {
    try {
        const { setupLanguage } = await import('./i18n/shared.min.js');
        await setupLanguage();
    } catch (error) {
        console.error('Translations unavailable, keeping the English page:', error);
    }
    document.documentElement.classList.remove('german-pending');
});

document.addEventListener('DOMContentLoaded', function() {
    if (!particlesSupported) return;

    const toggleButton = document.getElementById('toggle-particles');
    updateToggleButton();
    toggleButton.hidden = false;

    toggleButton.addEventListener('click', function() {
        particlesEnabled = !particlesEnabled;
        saveParticlePreference();

        if (particlesEnabled) {
            initParticles();
        } else {
            // Destroy particles to stop calculations
            destroyParticles();
        }

        updateToggleButton();
    });

    // Handle window resize to adjust particles for device changes.
    // Debounced, and height-only changes (mobile URL bar) are ignored.
    let lastWidth = window.innerWidth;
    window.addEventListener('resize', function() {
        if (window.innerWidth === lastWidth) return;
        lastWidth = window.innerWidth;

        if (!particlesEnabled) return;
        clearTimeout(startTimer);
        startTimer = setTimeout(initParticles, 250);
    });
});
