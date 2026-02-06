// ===== PARTICLE CANVAS =====
const canvas = document.getElementById('particleCanvas');
const ctx = canvas.getContext('2d');

canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

const particles = [];
const particleCount = 80;

class Particle {
    constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 2 + 0.5;
        this.speedX = (Math.random() - 0.5) * 0.5;
        this.speedY = (Math.random() - 0.5) * 0.5;
        this.color = Math.random() > 0.5 ? 'rgba(0, 255, 255, 0.6)' : 'rgba(255, 0, 255, 0.6)';
    }

    update() {
        this.x += this.speedX;
        this.y += this.speedY;

        if (this.x > canvas.width) this.x = 0;
        else if (this.x < 0) this.x = canvas.width;
        if (this.y > canvas.height) this.y = 0;
        else if (this.y < 0) this.y = canvas.height;
    }

    draw() {
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
    }
}

function initParticles() {
    for (let i = 0; i < particleCount; i++) {
        particles.push(new Particle());
    }
}

function animateParticles() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(particle => {
        particle.update();
        particle.draw();
    });
    requestAnimationFrame(animateParticles);
}

window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
});

initParticles();
animateParticles();

// ===== API CONFIGURATION =====
const API_BASE_URL = 'https://snxrajput-trial-api.vercel.app';
let currentApiEndpoint = 'number'; // Default endpoint

// ===== TAB SWITCHING =====
const tabs = document.querySelectorAll('.tab');
const searchInput = document.getElementById('searchInput');

tabs.forEach(tab => {
    tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');

        const tabType = tab.dataset.tab;
        currentApiEndpoint = getApiEndpoint(tabType);
        updatePlaceholder(tabType);

        // Clear previous results when switching tabs
        closeResults();
    });
});

function getApiEndpoint(tabType) {
    const endpoints = {
        mobile: 'number',
        adhar: 'aadhaar',
        family: 'search',
        mail: 'email'
    };
    return endpoints[tabType] || 'number';
}

function updatePlaceholder(tabType) {
    const placeholders = {
        mobile: 'ENTER MOBILE NO.',
        adhar: 'ENTER AADHAAR NO.',
        family: 'ENTER AADHAAR NO.',
        mail: 'ENTER EMAIL ADDRESS'
    };

    searchInput.placeholder = placeholders[tabType];
    searchInput.value = '';

    if (tabType === 'mail') {
        searchInput.type = 'email';
        searchInput.removeAttribute('maxlength');
    } else if (tabType === 'mobile') {
        searchInput.type = 'tel';
        searchInput.removeAttribute('maxlength');
    } else if (tabType === 'adhar' || tabType === 'family') {
        searchInput.type = 'tel';
        searchInput.removeAttribute('maxlength');
    }
}

// ===== SEARCH FUNCTIONALITY WITH API =====
const searchBtn = document.getElementById('searchBtn');

searchBtn.addEventListener('click', performSearch);
searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') performSearch();
});

searchInput.addEventListener('input', (e) => {
    const activeTab = document.querySelector('.tab.active').dataset.tab;
    if (activeTab === 'mobile' || activeTab === 'adhar' || activeTab === 'family') {
        e.target.value = e.target.value.replace(/[^0-9]/g, '');
    }
});

async function performSearch() {
    const activeTab = document.querySelector('.tab.active').dataset.tab;
    const searchValue = searchInput.value.trim();

    // Validate input - only check for empty
    if (!searchValue) {
        showNotification('⚠️ Please enter a value to search', 'error');
        return;
    }

    // Validate minimum length for mobile (10 digits minimum)
    if (activeTab === 'mobile' && searchValue.length < 10) {
        showNotification('⚠️ Mobile number must be at least 10 digits', 'error');
        return;
    }

    // Validate minimum length for Aadhaar (12 digits minimum)
    if ((activeTab === 'adhar' || activeTab === 'family') && searchValue.length < 12) {
        showNotification('⚠️ Aadhaar number must be at least 12 digits', 'error');
        return;
    }

    // Optional: validate email format only
    if (activeTab === 'mail' && !isValidEmail(searchValue)) {
        showNotification('⚠️ Please enter a valid email address', 'error');
        return;
    }

    // Call API - let API handle validation for mobile/aadhaar
    await callAPI(searchValue);
}

async function callAPI(inputValue) {
    searchBtn.disabled = true;
    searchBtn.textContent = 'SEARCHING...';

    try {
        // Build API URL
        // For email, don't encode the @ symbol as API doesn't accept %40
        const activeTab = document.querySelector('.tab.active').dataset.tab;
        const apiUrl = activeTab === 'mail'
            ? `${API_BASE_URL}/${currentApiEndpoint}/${inputValue}`
            : `${API_BASE_URL}/${currentApiEndpoint}/${encodeURIComponent(inputValue)}`;

        // Make API call
        const response = await fetch(apiUrl);

        if (!response.ok) {
            // Try to get error message from response
            let errorMessage = `API Error: ${response.status}`;
            try {
                const errorText = await response.text();
                if (errorText) {
                    errorMessage = errorText;
                }
            } catch (e) {
                // Use default error message
            }
            throw new Error(errorMessage);
        }

        // Check content type
        const contentType = response.headers.get('content-type');
        let data;

        if (contentType && contentType.includes('application/json')) {
            // Parse as JSON
            data = await response.json();
        } else {
            // Handle as text/HTML
            const textData = await response.text();

            // Try to extract just the search results section
            const searchResultsMatch = textData.match(/🔍 SEARCH RESULTS[\s\S]*$/);
            const cleanText = searchResultsMatch ? searchResultsMatch[0] : textData;

            // Remove the search results header line
            const finalText = cleanText.replace(/^🔍 SEARCH RESULTS\n={40}\n/, '');

            data = {
                response: finalText.trim()
            };
        }

        // Display results
        displayAPIResults(data, inputValue);
        showNotification('✓ Search completed successfully!', 'success');

    } catch (error) {
        console.error('API Error:', error);
        showNotification(`❌ ${error.message}`, 'error');
        displayAPIResults({ error: error.message }, inputValue);
    } finally {
        searchBtn.disabled = false;
        searchBtn.textContent = 'SEARCH 🔍';
    }
}

function displayAPIResults(data, searchValue) {
    // Create results container if it doesn't exist
    let resultsContainer = document.getElementById('apiResults');

    if (!resultsContainer) {
        resultsContainer = document.createElement('div');
        resultsContainer.id = 'apiResults';
        resultsContainer.className = 'api-results';

        const mainCard = document.querySelector('.main-card');
        const statusElement = document.querySelector('.status');
        mainCard.insertBefore(resultsContainer, statusElement);

        // Add CSS for results
        addResultsCSS();
    }

    let resultContent = '';

    // Check if this is a text response
    if (data.response && typeof data.response === 'string') {
        // Parse the text response
        const parsedData = parseTextResponse(data.response);

        if (parsedData.results && parsedData.results.length > 0) {
            // Display as cards
            resultContent = `
                <div class="results-info">
                    <span class="info-badge">Status: ${parsedData.status || 'success'}</span>
                    <span class="info-badge">Count: ${parsedData.count || parsedData.results.length}</span>
                    ${parsedData.searchTime ? `<span class="info-badge">Time: ${parsedData.searchTime}</span>` : ''}
                </div>
                <div class="results-cards">
                    ${parsedData.results.map((item, index) => createResultCard(item, index)).join('')}
                </div>
            `;
        } else {
            resultContent = '<div class="no-results">❌ No data found</div>';
        }
    } else if (data.error) {
        // Error response
        resultContent = `<div class="error-message">❌ Error: ${data.error}</div>`;
    } else {
        // JSON response - format it
        resultContent = `<pre class="result-json">${JSON.stringify(data, null, 2)}</pre>`;
    }

    // Format and display results
    resultsContainer.innerHTML = `
        <div class="results-header">
            <h3>SEARCH RESULTS</h3>
            <button class="close-results" onclick="closeResults()">✕</button>
        </div>
        <div class="results-content">
            <div class="result-item">
                <span class="result-label">Query:</span>
                <span class="result-value">${searchValue}</span>
            </div>
            <div class="result-divider"></div>
            ${resultContent}
        </div>
    `;

    resultsContainer.style.display = 'block';

    // Scroll to results
    setTimeout(() => {
        resultsContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 100);
}

function parseTextResponse(text) {
    try {
        // Extract status
        const statusMatch = text.match(/● Status: (\w+)/);
        const status = statusMatch ? statusMatch[1] : null;

        // Extract count
        const countMatch = text.match(/● Count: (\d+)/);
        const count = countMatch ? parseInt(countMatch[1]) : 0;

        // Extract search time
        const timeMatch = text.match(/● Search Time: ([\d.]+ms)/);
        const searchTime = timeMatch ? timeMatch[1] : null;

        // Extract results array - find the JSON array in the text
        const resultsMatch = text.match(/● Results: (\[[\s\S]*\])/);
        let results = [];

        if (resultsMatch) {
            // Clean the JSON string
            let jsonStr = resultsMatch[1];
            // Parse the JSON array
            results = JSON.parse(jsonStr);
        }

        return {
            status,
            count,
            searchTime,
            results
        };
    } catch (error) {
        console.error('Parse error:', error);
        return { results: [] };
    }
}

function createResultCard(item, index) {
    const fields = [];

    // Define field labels
    const fieldLabels = {
        mobile: '📱 Mobile',
        name: '👤 Name',
        fname: '👨 Father Name',
        address: '📍 Address',
        alt: '📞 Alternate',
        circle: '🌐 Circle',
        id: '🆔 ID',
        email: '📧 Email',
        aadhaar: '🆔 Aadhaar',
        dob: '📅 DOB',
        gender: '⚧ Gender',
        state: '🗺️ State'
    };

    // Build field rows
    for (const [key, value] of Object.entries(item)) {
        if (value && value !== '') {
            const label = fieldLabels[key] || key;
            fields.push(`
                <div class="card-field">
                    <span class="field-label">${label}:</span>
                    <span class="field-value">${value}</span>
                </div>
            `);
        }
    }

    return `
        <div class="result-card">
            <div class="card-header">Result #${index + 1}</div>
            <div class="card-body">
                ${fields.join('')}
            </div>
        </div>
    `;
}

function closeResults() {
    const resultsContainer = document.getElementById('apiResults');
    if (resultsContainer) {
        resultsContainer.style.display = 'none';
    }
}

function addResultsCSS() {
    const style = document.createElement('style');
    style.textContent = `
        .api-results {
            background: rgba(0, 0, 0, 0.7);
            border: 2px solid var(--cyan);
            border-radius: 12px;
            padding: 20px;
            margin-top: 20px;
            margin-bottom: 20px;
            display: none;
            box-shadow: 0 0 30px rgba(0, 255, 255, 0.3);
        }
        
        .results-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 15px;
            padding-bottom: 10px;
            border-bottom: 1px solid rgba(0, 255, 255, 0.3);
        }
        
        .results-header h3 {
            font-family: 'Orbitron', sans-serif;
            font-size: 1rem;
            color: var(--cyan);
            letter-spacing: 2px;
            margin: 0;
        }
        
        .close-results {
            background: none;
            border: 2px solid rgba(255, 255, 255, 0.2);
            border-radius: 50%;
            width: 30px;
            height: 30px;
            color: white;
            cursor: pointer;
            font-size: 1.2rem;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.3s ease;
        }
        
        .close-results:hover {
            border-color: var(--cyan);
            background: rgba(0, 255, 255, 0.1);
            transform: rotate(90deg);
        }
        
        .results-content {
            font-family: 'Space Mono', monospace;
            font-size: 0.85rem;
        }
        
        .result-item {
            display: flex;
            gap: 10px;
            margin-bottom: 8px;
        }
        
        .result-label {
            color: var(--pink);
            font-weight: 700;
            min-width: 100px;
        }
        
        .result-value {
            color: var(--cyan);
        }
        
        .result-divider {
            height: 1px;
            background: rgba(255, 255, 255, 0.1);
            margin: 15px 0;
        }
        
        .results-info {
            display: flex;
            gap: 10px;
            margin-bottom: 15px;
            flex-wrap: wrap;
        }
        
        .info-badge {
            background: rgba(0, 255, 0, 0.1);
            border: 1px solid var(--green);
            color: var(--green);
            padding: 6px 12px;
            border-radius: 6px;
            font-size: 0.8rem;
            font-weight: 600;
        }
        
        .results-cards {
            display: flex;
            flex-direction: column;
            gap: 15px;
        }
        
        .result-card {
            background: rgba(20, 20, 40, 0.6);
            border: 2px solid rgba(0, 255, 255, 0.3);
            border-radius: 10px;
            overflow: hidden;
            transition: all 0.3s ease;
        }
        
        .result-card:hover {
            border-color: var(--cyan);
            box-shadow: 0 0 20px rgba(0, 255, 255, 0.3);
            transform: translateY(-2px);
        }
        
        .card-header {
            background: rgba(0, 255, 255, 0.1);
            padding: 10px 15px;
            font-family: 'Orbitron', sans-serif;
            font-size: 0.9rem;
            font-weight: 700;
            color: var(--cyan);
            border-bottom: 1px solid rgba(0, 255, 255, 0.2);
        }
        
        .card-body {
            padding: 15px;
        }
        
        .card-field {
            display: flex;
            gap: 10px;
            margin-bottom: 10px;
            align-items: flex-start;
        }
        
        .card-field:last-child {
            margin-bottom: 0;
        }
        
        .field-label {
            color: var(--pink);
            font-weight: 700;
            min-width: 140px;
            flex-shrink: 0;
        }
        
        .field-value {
            color: white;
            word-break: break-word;
        }
        
        .no-results {
            text-align: center;
            padding: 40px 20px;
            font-size: 1.1rem;
            color: var(--pink);
            font-weight: 600;
        }
        
        .error-message {
            background: rgba(255, 0, 102, 0.1);
            border: 2px solid #ff0066;
            border-radius: 8px;
            padding: 20px;
            color: #ff0066;
            text-align: center;
            font-weight: 600;
        }
        
        .result-json {
            background: rgba(0, 0, 0, 0.5);
            border: 1px solid rgba(0, 255, 255, 0.2);
            border-radius: 8px;
            padding: 15px;
            color: var(--green);
            overflow-x: auto;
            max-height: 400px;
            overflow-y: auto;
            white-space: pre-wrap;
            word-wrap: break-word;
        }
        
        .result-json::-webkit-scrollbar,
        .results-cards::-webkit-scrollbar {
            width: 8px;
            height: 8px;
        }
        
        .result-json::-webkit-scrollbar-track,
        .results-cards::-webkit-scrollbar-track {
            background: rgba(0, 0, 0, 0.3);
            border-radius: 4px;
        }
        
        .result-json::-webkit-scrollbar-thumb,
        .results-cards::-webkit-scrollbar-thumb {
            background: rgba(0, 255, 0, 0.5);
            border-radius: 4px;
        }
        
        .result-json::-webkit-scrollbar-thumb:hover,
        .results-cards::-webkit-scrollbar-thumb:hover {
            background: rgba(0, 255, 0, 0.7);
        }
        
        @media (max-width: 640px) {
            .field-label {
                min-width: 120px;
                font-size: 0.8rem;
            }
            
            .field-value {
                font-size: 0.85rem;
            }
        }
    `;
    document.head.appendChild(style);
}

function isValidMobile(mobile) {
    return /^[0-9]{10}$/.test(mobile);
}

function isValidAdhar(adhar) {
    return /^[0-9]{12}$/.test(adhar);
}

function isValidEmail(email) {
    // Standard email regex that allows uppercase, lowercase, numbers, and common special characters
    return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email);
}

// ===== NOTIFICATION SYSTEM =====
function showNotification(message, type = 'info') {
    const existing = document.querySelector('.notification');
    if (existing) existing.remove();

    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => notification.classList.add('show'), 10);

    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

const notificationStyles = document.createElement('style');
notificationStyles.textContent = `
    .notification {
        position: fixed;
        top: 20px;
        right: 20px;
        background: rgba(10, 10, 20, 0.98);
        backdrop-filter: blur(20px);
        border: 2px solid;
        border-radius: 12px;
        padding: 16px 24px;
        font-family: 'Rajdhani', sans-serif;
        font-size: 0.95rem;
        font-weight: 600;
        color: white;
        z-index: 9999;
        transform: translateX(400px);
        transition: transform 0.3s ease;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.8);
        max-width: 350px;
    }
    
    .notification.show {
        transform: translateX(0);
    }
    
    .notification.success {
        border-color: #00ff00;
        box-shadow: 0 8px 32px rgba(0, 255, 0, 0.4);
    }
    
    .notification.error {
        border-color: #ff0066;
        box-shadow: 0 8px 32px rgba(255, 0, 102, 0.4);
    }
    
    .notification.info {
        border-color: #00ffff;
        box-shadow: 0 8px 32px rgba(0, 255, 255, 0.4);
    }
    
    @media (max-width: 640px) {
        .notification {
            top: 10px;
            right: 10px;
            left: 10px;
            max-width: none;
        }
    }
`;
document.head.appendChild(notificationStyles);

// ===== SET AVATAR IMAGE =====
function setAvatar() {
    document.getElementById('avatarImg').src = 'https://i.ibb.co/SX4FNY6Q/image.png';
}

// ===== PAGE LOAD =====
window.addEventListener('load', () => {
    setAvatar();

    // Entrance animation
    const cards = document.querySelectorAll('.main-card, .profile-card');
    cards.forEach((card, index) => {
        card.style.opacity = '0';
        card.style.transform = 'translateY(20px)';
        setTimeout(() => {
            card.style.transition = 'all 0.6s ease';
            card.style.opacity = '1';
            card.style.transform = 'translateY(0)';
        }, 100 * (index + 1));
    });
});

// Console greeting
console.log('%c🔒 CYBER LOOKUP SYSTEM', 'color: #00ffff; font-size: 18px; font-weight: bold;');
console.log('%c⚡ System Ready', 'color: #00ff00; font-size: 14px;');
console.log('%c🌐 API Integration Active', 'color: #ff00ff; font-size: 14px;');