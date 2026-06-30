document.addEventListener('DOMContentLoaded', () => {
    // -------------------------------------------------------------
    // STATE VARIABLES
    // -------------------------------------------------------------
    let allUpdates = [];
    let currentFilterType = 'all';
    let searchQuery = '';
    let selectedUpdateId = null;

    // -------------------------------------------------------------
    // DOM ELEMENTS
    // -------------------------------------------------------------
    const btnRefresh = document.getElementById('btn-refresh');
    const searchInput = document.getElementById('search-input');
    const searchClear = document.getElementById('search-clear');
    const notesGrid = document.getElementById('notes-grid');
    const loadingState = document.getElementById('loading-state');
    const errorState = document.getElementById('error-state');
    const errorMessage = document.getElementById('error-message');
    const btnRetry = document.getElementById('btn-retry');
    const emptyState = document.getElementById('empty-state');
    const btnClearFilters = document.getElementById('btn-clear-filters');
    const cacheStatus = document.getElementById('cache-status');
    const filterTabs = document.querySelectorAll('#filter-group-types .filter-tab');
    
    // Modal Elements
    const tweetModal = document.getElementById('tweet-modal');
    const btnCloseModal = document.getElementById('btn-close-modal');
    const btnCancelTweet = document.getElementById('btn-cancel-tweet');
    const btnSubmitTweet = document.getElementById('btn-submit-tweet');
    const tweetTextarea = document.getElementById('tweet-textarea');
    const modalBadge = document.getElementById('modal-badge');
    const modalDate = document.getElementById('modal-date');
    const modalPreviewText = document.getElementById('modal-preview-text');
    const charCounter = document.getElementById('char-counter');
    const charProgressCircle = document.getElementById('char-progress-circle');
    const charWarning = document.getElementById('char-warning');
    const toastContainer = document.getElementById('toast-container');

    // Circular Progress Ring configuration
    const circleRadius = 8;
    const circumference = 2 * Math.PI * circleRadius;
    if (charProgressCircle) {
        charProgressCircle.style.strokeDasharray = `${circumference} ${circumference}`;
        charProgressCircle.style.strokeDashoffset = circumference;
    }

    // -------------------------------------------------------------
    // EVENT LISTENERS
    // -------------------------------------------------------------
    btnRefresh.addEventListener('click', () => fetchReleases(true));
    btnRetry.addEventListener('click', () => fetchReleases(true));
    btnClearFilters.addEventListener('click', clearFilters);
    
    // Search inputs
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        searchClear.style.display = searchQuery ? 'block' : 'none';
        applyFiltersAndRender();
    });
    
    searchClear.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        searchClear.style.display = 'none';
        searchInput.focus();
        applyFiltersAndRender();
    });

    // Filter tabs
    filterTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            filterTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            currentFilterType = tab.getAttribute('data-type');
            applyFiltersAndRender();
        });
    });

    // Modal Close operations
    btnCloseModal.addEventListener('click', closeModal);
    btnCancelTweet.addEventListener('click', closeModal);
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) closeModal();
    });
    
    // Keyboard accessibility
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && tweetModal.classList.contains('active')) {
            closeModal();
        }
    });

    // Tweet Input character updates
    tweetTextarea.addEventListener('input', updateCharCount);

    // Tweet Submit
    btnSubmitTweet.addEventListener('click', executeTweet);

    // -------------------------------------------------------------
    // DATA FETCHING
    // -------------------------------------------------------------
    async function fetchReleases(forceRefresh = false) {
        setLoading(true);
        btnRefresh.classList.add('loading');
        
        const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
        try {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            if (data.success) {
                allUpdates = data.updates;
                
                // Show cache warning if parsing failed during forced fetch
                if (data.warning) {
                    showToast(data.warning, 'warning');
                } else if (forceRefresh) {
                    showToast('Successfully fetched fresh BigQuery release notes!', 'success');
                }
                
                updateCacheTime(data.last_fetched);
                applyFiltersAndRender();
            } else {
                throw new Error(data.error || 'Unknown API failure');
            }
        } catch (error) {
            console.error('Error fetching release notes:', error);
            setError(error.message);
        } finally {
            setLoading(false);
            btnRefresh.classList.remove('loading');
        }
    }

    // -------------------------------------------------------------
    // UI STATE MANAGEMENT
    // -------------------------------------------------------------
    function setLoading(isLoading) {
        loadingState.style.display = isLoading ? 'flex' : 'none';
        if (isLoading) {
            notesGrid.style.display = 'none';
            errorState.style.display = 'none';
            emptyState.style.display = 'none';
        }
    }

    function setError(msg) {
        errorState.style.display = 'flex';
        notesGrid.style.display = 'none';
        loadingState.style.display = 'none';
        emptyState.style.display = 'none';
        errorMessage.textContent = msg;
    }

    function updateCacheTime(timestamp) {
        const date = new Date(timestamp * 1000);
        const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        cacheStatus.textContent = `Last Checked: ${timeStr}`;
    }

    function clearFilters() {
        searchInput.value = '';
        searchQuery = '';
        searchClear.style.display = 'none';
        currentFilterType = 'all';
        filterTabs.forEach(t => {
            if (t.getAttribute('data-type') === 'all') t.classList.add('active');
            else t.classList.remove('active');
        });
        applyFiltersAndRender();
    }

    // -------------------------------------------------------------
    // RENDER & FILTER LOGIC
    // -------------------------------------------------------------
    function applyFiltersAndRender() {
        let filtered = allUpdates;

        // Apply tab filter
        if (currentFilterType !== 'all') {
            if (currentFilterType === 'Other') {
                const knownTypes = ['Feature', 'Change', 'Deprecation'];
                filtered = filtered.filter(item => !knownTypes.includes(item.type));
            } else {
                filtered = filtered.filter(item => item.type === currentFilterType);
            }
        }

        // Apply search query
        if (searchQuery) {
            filtered = filtered.filter(item => {
                const contentText = cleanHtmlTags(item.content).toLowerCase();
                const typeText = item.type.toLowerCase();
                const dateText = item.date.toLowerCase();
                
                return contentText.includes(searchQuery) || 
                       typeText.includes(searchQuery) || 
                       dateText.includes(searchQuery);
            });
        }

        renderGrid(filtered);
    }

    function renderGrid(updates) {
        notesGrid.innerHTML = '';
        
        if (updates.length === 0) {
            notesGrid.style.display = 'none';
            emptyState.style.display = 'flex';
            return;
        }

        emptyState.style.display = 'none';
        notesGrid.style.display = 'grid';

        updates.forEach(item => {
            const card = document.createElement('article');
            card.className = `release-card ${selectedUpdateId === item.id ? 'selected' : ''}`;
            card.setAttribute('data-id', item.id);
            
            // Map type to badge styling
            let typeClass = 'general';
            if (item.type === 'Feature') typeClass = 'feature';
            else if (item.type === 'Change') typeClass = 'change';
            else if (item.type === 'Deprecation') typeClass = 'deprecation';
            
            card.innerHTML = `
                <div>
                    <div class="card-header">
                        <span class="badge ${typeClass}">${item.type}</span>
                        <time class="card-date">${item.date}</time>
                    </div>
                    <div class="card-content">
                        ${item.content}
                    </div>
                </div>
                <div class="card-footer">
                    <button class="btn-tweet-card" title="Select and compose tweet about this update">
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                        <span>Select to Tweet</span>
                    </button>
                </div>
            `;

            // Card highlight and tweet composer interaction
            card.addEventListener('click', (e) => {
                // Remove previous selected class
                document.querySelectorAll('.release-card').forEach(c => c.classList.remove('selected'));
                
                selectedUpdateId = item.id;
                card.classList.add('selected');

                // If Tweet button was clicked, or click is within card body
                // We show the Tweet Composer modal
                openTweetModal(item);
            });

            notesGrid.appendChild(card);
        });
    }

    // Helper to strip HTML tags for plain text summaries
    function cleanHtmlTags(htmlStr) {
        const doc = new DOMParser().parseFromString(htmlStr, 'text/html');
        return doc.body.textContent || doc.body.innerText || "";
    }

    // -------------------------------------------------------------
    // TWEET MODAL & COMPOSER ACTIONS
    // -------------------------------------------------------------
    function openTweetModal(item) {
        let typeClass = 'general';
        if (item.type === 'Feature') typeClass = 'feature';
        else if (item.type === 'Change') typeClass = 'change';
        else if (item.type === 'Deprecation') typeClass = 'deprecation';

        modalBadge.className = `badge ${typeClass}`;
        modalBadge.textContent = item.type;
        modalDate.textContent = item.date;

        const cleanText = cleanHtmlTags(item.content).replace(/\s+/g, ' ').trim();
        modalPreviewText.textContent = cleanText;

        // Compose Default Tweet text
        // Limit text length to fit within Twitter limits including link and hashtags
        const maxTextSnippetLength = 150;
        let snippet = cleanText;
        if (snippet.length > maxTextSnippetLength) {
            snippet = snippet.substring(0, maxTextSnippetLength - 3) + '...';
        }

        const tagText = `#BigQuery #${item.type}`;
        const link = `https://cloud.google.com/bigquery/docs/release-notes`;
        
        tweetTextarea.value = `BigQuery ${item.type} (${item.date}): "${snippet}" ${link} ${tagText}`;
        
        // Show modal
        tweetModal.classList.add('active');
        tweetModal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden'; // Lock background scroll
        
        // Update character count
        updateCharCount();
        
        // Autofocus textarea
        setTimeout(() => {
            tweetTextarea.focus();
            tweetTextarea.setSelectionRange(tweetTextarea.value.length, tweetTextarea.value.length);
        }, 100);
    }

    function closeModal() {
        tweetModal.classList.remove('active');
        tweetModal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = ''; // Unlock background scroll
    }

    function updateCharCount() {
        const textLength = tweetTextarea.value.length;
        charCounter.textContent = `${textLength} / 280`;

        // Progress Circle calculation
        const limitPercentage = Math.min(textLength / 280, 1);
        const offset = circumference - (limitPercentage * circumference);
        charProgressCircle.style.strokeDashoffset = offset;

        // Visual alerts depending on limits
        if (textLength >= 280) {
            charCounter.style.color = '#ef4444';
            charProgressCircle.style.stroke = '#ef4444';
            charWarning.textContent = "Character limit reached!";
            charWarning.style.display = 'block';
            charWarning.style.color = '#ef4444';
        } else if (textLength >= 250) {
            charCounter.style.color = '#f59e0b';
            charProgressCircle.style.stroke = '#f59e0b';
            charWarning.textContent = "Approaching limit!";
            charWarning.style.display = 'block';
            charWarning.style.color = '#f59e0b';
        } else {
            charCounter.style.color = 'var(--text-secondary)';
            charProgressCircle.style.stroke = 'var(--color-primary)';
            charWarning.style.display = 'none';
        }
    }

    function executeTweet() {
        const tweetText = tweetTextarea.value.trim();
        if (!tweetText) {
            showToast('Tweet content cannot be empty!', 'error');
            return;
        }

        if (tweetText.length > 280) {
            showToast('Tweet exceeds character limit of 280!', 'error');
            return;
        }

        // Generate X (Twitter) Share Intent URL
        const shareUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
        
        // Open X sharing in a new window
        window.open(shareUrl, '_blank', 'width=550,height=420,referrerpolicy=no-referrer');
        
        showToast('Redirected to X (Twitter) for sharing!', 'success');
        closeModal();
    }

    // -------------------------------------------------------------
    // TOAST NOTIFICATIONS
    // -------------------------------------------------------------
    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        // Pick an icon based on toast type
        let iconSvg = '';
        if (type === 'success') {
            iconSvg = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
        } else if (type === 'warning' || type === 'error') {
            iconSvg = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;
        } else {
            iconSvg = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`;
        }

        toast.innerHTML = `
            ${iconSvg}
            <span>${message}</span>
        `;
        
        toastContainer.appendChild(toast);

        // Animate show
        setTimeout(() => toast.classList.add('show'), 50);

        // Animate remove
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 4000);
    }

    // -------------------------------------------------------------
    // INITIAL LOAD
    // -------------------------------------------------------------
    fetchReleases();
});
