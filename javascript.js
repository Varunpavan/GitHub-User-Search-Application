// GitHub User Search Application - script.js

let searchFormEle = document.getElementById("searchForm")
let searchInputEle = document.getElementById("searchInput")
let themeToggleBtn = document.getElementById("themeToggle")
let searchHistoryEle = document.getElementById("searchHistory")
let emptyStateEle = document.getElementById("emptyState")
let loadingStateEle = document.getElementById("loadingState")
let errorStateEle = document.getElementById("errorState")
let errorMessageEle = document.getElementById("errorMessage")
let profileResultEle = document.getElementById("profileResult")

let STORAGE_KEY = "gh_lens_history"

// current app data
let currentUser = null
let currentRepos = []
let searchHistory = []
let currentSortFilter = "stars"
let currentLangFilter = "All"
let isDarkMode = true


// -------------------------
// Load & Save History
// -------------------------

function loadHistory() {
    try {
        let savedData = localStorage.getItem(STORAGE_KEY)
        searchHistory = savedData ? JSON.parse(savedData) : []
    } catch (error) {
        searchHistory = []
    }
}

function saveHistory() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(searchHistory))
}

function addToHistory(username) {
    let cleanName = username.toLowerCase().trim()
    if (!cleanName) return

    // remove if already exists, then add to front
    searchHistory = searchHistory.filter(function(item) {
        return item !== cleanName
    })
    searchHistory.unshift(cleanName)

    // keep only last 8
    searchHistory = searchHistory.slice(0, 8)
    saveHistory()
}


// -------------------------
// Show / Hide Views
// -------------------------

function showView(viewName) {
    emptyStateEle.classList.add("hidden")
    loadingStateEle.classList.add("hidden")
    errorStateEle.classList.add("hidden")
    profileResultEle.classList.add("hidden")

    if (viewName === "empty") {
        emptyStateEle.classList.remove("hidden")
    }
    if (viewName === "loading") {
        loadingStateEle.classList.remove("hidden")
    }
    if (viewName === "error") {
        errorStateEle.classList.remove("hidden")
    }
    if (viewName === "result") {
        profileResultEle.classList.remove("hidden")
    }
}


// -------------------------
// GitHub API Calls
// -------------------------

function fetchUserProfile(username) {
    let userUrl = "https://api.github.com/users/" + username
    let reposUrl = "https://api.github.com/users/" + username + "/repos?per_page=100&sort=updated"

    showView("loading")

    Promise.all([
            fetch(userUrl),
            fetch(reposUrl)
        ])
        .then(function(responses) {
            let userResponse = responses[0]
            let reposResponse = responses[1]

            if (!userResponse.ok) {
                if (userResponse.status === 404) {
                    throw new Error("This user doesn't exist on GitHub.")
                }
                if (userResponse.status === 403) {
                    throw new Error("GitHub rate limit reached. Try again later.")
                }
                throw new Error("Failed to fetch profile. Try again.")
            }

            return Promise.all([
                userResponse.json(),
                reposResponse.json()
            ])
        })
        .then(function(data) {
            let userData = data[0]
            let reposData = data[1]

            currentUser = userData
            currentRepos = Array.isArray(reposData) ? reposData : []
            currentLangFilter = "All"
            currentSortFilter = "stars"

            addToHistory(username)
            renderHistory()
            renderProfile()
            showView("result")
        })
        .catch(function(error) {
            currentUser = null
            currentRepos = []
            errorMessageEle.innerText = error.message || "Something went wrong."
            showView("error")
        })
}


// -------------------------
// Repo Helpers
// -------------------------

function getLanguageColor(language) {
    let colorMap = {
        JavaScript: "#f1e05a",
        TypeScript: "#3178c6",
        Python: "#3572A5",
        Java: "#b07219",
        HTML: "#e34c26",
        CSS: "#563d7c",
        Go: "#00ADD8",
        Rust: "#dea584"
    }

    return colorMap[language] || "#8B949E"
}

function getAllLanguages() {
    let langList = currentRepos
        .map(function(repo) {
            return repo.language
        })
        .filter(function(lang) {
            return lang !== null && lang !== undefined
        })

    let uniqueLangs = [...new Set(langList)]
    return ["All", ...uniqueLangs]
}

function getFilteredRepos() {
    let filteredRepos = [...currentRepos]

    // apply language filter
    if (currentLangFilter !== "All") {
        filteredRepos = filteredRepos.filter(function(repo) {
            return repo.language === currentLangFilter
        })
    }

    // apply sort
    if (currentSortFilter === "stars") {
        filteredRepos.sort(function(a, b) {
            return (b.stargazers_count || 0) - (a.stargazers_count || 0)
        })
    } else {
        filteredRepos.sort(function(a, b) {
            return new Date(b.updated_at) - new Date(a.updated_at)
        })
    }

    return filteredRepos.slice(0, 8)
}


// -------------------------
// Render History
// -------------------------

function renderHistory() {
    searchHistoryEle.innerHTML = ""

    for (let i = 0; i < searchHistory.length; i++) {
        let username = searchHistory[i]

        let chipBtn = document.createElement("button")
        chipBtn.textContent = username
        chipBtn.classList.add("history-chip")
        chipBtn.addEventListener("click", function() {
            fetchUserProfile(username)
        })

        searchHistoryEle.appendChild(chipBtn)
    }

    // add clear button if history exists
    if (searchHistory.length > 0) {
        let clearBtn = document.createElement("button")
        clearBtn.textContent = "CLEAR"
        clearBtn.classList.add("clear-btn")
        clearBtn.addEventListener("click", function() {
            localStorage.removeItem(STORAGE_KEY)
            searchHistory = []
            renderHistory()
        })

        searchHistoryEle.appendChild(clearBtn)
    }
}


// -------------------------
// Render Profile
// -------------------------

function renderProfile() {
    if (!currentUser) {
        profileResultEle.innerHTML = ""
        return
    }

    let user = currentUser
    let languages = getAllLanguages()
    let repos = getFilteredRepos()

    // build language dropdown options
    let languageOptionsHtml = ""
    for (let i = 0; i < languages.length; i++) {
        let lang = languages[i]
        let isSelected = lang === currentLangFilter ? "selected" : ""
        languageOptionsHtml += '<option value="' + lang + '" ' + isSelected + '>' + lang + '</option>'
    }

    // build repo cards
    let repoCardsHtml = ""
    if (repos.length === 0) {
        repoCardsHtml = '<div class="no-repos-message">No repositories found matching your current filter.</div>'
    } else {
        for (let i = 0; i < repos.length; i++) {
            let repo = repos[i]
            let repoDescription = repo.description || "No description provided."
            let repoLanguage = repo.language || "Mixed"
            let langColor = getLanguageColor(repo.language)
            let updatedYear = new Date(repo.updated_at).getFullYear()

            repoCardsHtml += `
                <a href="${repo.html_url}" target="_blank" class="glass-card repo-card">
                    <div class="repo-card-top">
                        <div class="repo-name-row">
                            <svg class="repo-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                    d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                            </svg>
                            <span class="repo-name">${repo.name}</span>
                        </div>
                        <p class="repo-description">${repoDescription}</p>
                    </div>
                    <div class="repo-card-bottom">
                        <div class="repo-meta-left">
                            <span class="repo-language">
                                <span class="lang-dot" style="background-color: ${langColor}"></span>
                                ${repoLanguage}
                            </span>
                            <span class="repo-stars">
                                <svg fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                                </svg>
                                ${repo.stargazers_count}
                            </span>
                        </div>
                        <span class="repo-year">${updatedYear}</span>
                    </div>
                </a>
            `
        }
    }

    let userBio = user.bio || "This developer prefers a quiet profile."
    let userName = user.name || user.login

    profileResultEle.innerHTML = `
        <div class="glass-card profile-card">

            <div class="profile-actions flex gap-2">
                <button id="shareBtn" class="action-btn" title="Copy profile URL">
                    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                            d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                    </svg>
                </button>
                <a href="${user.html_url}" target="_blank" class="action-btn" title="Open GitHub profile">
                    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                            d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m-6-6L10 14" />
                    </svg>
                </a>
            </div>

            <div class="flex flex-col md:flex-row gap-8 items-start">
                <img src="${user.avatar_url}" class="profile-avatar" alt="Avatar">
                <div class="profile-info">
                    <h2 class="profile-name">${userName}</h2>
                    <span class="profile-username">@${user.login}</span>
                    <p class="profile-bio">"${userBio}"</p>

                    <div class="stats-grid grid grid-cols-3 gap-3">
                        <div class="stat-box">
                            <span class="stat-count">${user.public_repos}</span>
                            <span class="stat-label">Repos</span>
                        </div>
                        <div class="stat-box">
                            <span class="stat-count">${user.followers}</span>
                            <span class="stat-label">Followers</span>
                        </div>
                        <div class="stat-box">
                            <span class="stat-count">${user.following}</span>
                            <span class="stat-label">Following</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div class="repos-section">
            <div class="repos-header flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <h3 class="repos-title">Project Highlights</h3>
                <div class="flex gap-2">
                    <select id="langSelect" class="filter-select">
                        ${languageOptionsHtml}
                    </select>
                    <select id="sortSelect" class="filter-select">
                        <option value="stars" ${currentSortFilter === "stars" ? "selected" : ""}>Most Stars</option>
                        <option value="updated" ${currentSortFilter === "updated" ? "selected" : ""}>Recently Active</option>
                    </select>
                </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                ${repoCardsHtml}
            </div>
        </div>
    `

    // attach share button click
    let shareBtn = document.getElementById("shareBtn")
    if (shareBtn) {
        shareBtn.addEventListener("click", function() {
            navigator.clipboard.writeText(user.html_url)
            alert("URL copied to clipboard!")
        })
    }

    // attach language filter change
    let langSelectEle = document.getElementById("langSelect")
    if (langSelectEle) {
        langSelectEle.addEventListener("change", function(event) {
            currentLangFilter = event.target.value
            renderProfile()
        })
    }

    // attach sort filter change
    let sortSelectEle = document.getElementById("sortSelect")
    if (sortSelectEle) {
        sortSelectEle.addEventListener("change", function(event) {
            currentSortFilter = event.target.value
            renderProfile()
        })
    }
}


// -------------------------
// Event Listeners
// -------------------------

searchFormEle.addEventListener("submit", function(event) {
    event.preventDefault()
    let username = searchInputEle.value.trim()
    if (username) {
        fetchUserProfile(username)
    }
})

themeToggleBtn.addEventListener("click", function() {
    isDarkMode = !isDarkMode
    document.body.classList.toggle("light-mode", !isDarkMode)
})

// press "/" to focus the search input
document.addEventListener("keydown", function(event) {
    if (event.key === "/") {
        event.preventDefault()
        searchInputEle.focus()
    }
})


// -------------------------
// Start the App
// -------------------------

loadHistory()
renderHistory()
showView("empty")