# BigQuery Release Notes Explorer & Share Tool

A lightweight, modern web application that fetches the official Google Cloud BigQuery release notes feed, parses individual updates, and provides a sleek interactive interface to browse and share them on X (formerly Twitter).

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-000000?style=for-the-badge&logo=flask&logoColor=white)

---

## ✨ Features

* **Sub-Update Granularity**: BigQuery release feeds combine multiple announcements under a single date entry. This application automatically splits these entries into discrete cards (Features, Changes, Deprecations), allowing you to focus on or share *specific* updates.
* **Smart Backend Caching**: The Python Flask backend caches feed details in a local file (`feed_cache.json`) for up to 1 hour, saving bandwidth, reducing API requests to Google Cloud, and speeding up app load times.
* **In-App Tweet Composer**: Clicking any release note brings up a custom composer modal showing a real-time character counter and visual progress ring. It pre-composes a clean, concise tweet containing the update title, date, a shortened description snippet, hashtags, and the official documentation link.
* **Visual Excellence (Cyberpunk/Dark Mode)**:
  - Translucent glassmorphism cards.
  - Floating background gradient glow blobs.
  - Micro-interactions (card hover lift, animated loading spinner, glowing button borders).
* **Live Search & Filtering**: Fast search across titles, dates, or body content, alongside tab filters to isolate specific update types (Features, Changes, Deprecations, or General updates).

---

## 📁 File Structure

```text
├── app.py                 # Flask server (fetches, parses, and caches RSS feed)
├── requirements.txt       # Project python dependencies
├── .gitignore             # Git ignore patterns for Python, venv, and IDE settings
├── templates/
│   └── index.html         # Single-page interface & modal layout
└── static/
    ├── app.js             # State manager, search filtering, and tweet composition
    └── style.css          # Color variables, transitions, and responsive grid layouts
```

---

## 🚀 Getting Started

### Prerequisites

Ensure you have Python 3.10+ installed on your computer.

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/luizfelipecguimaraes/bigquery-notes.git
   cd bigquery-notes
   ```

2. **Create a virtual environment:**
   * On Windows:
     ```powershell
     py -m venv .venv
     .venv\Scripts\activate
     ```
   * On macOS/Linux:
     ```bash
     python3 -m venv .venv
     source .venv/bin/activate
     ```

3. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Run the Flask application:**
   ```bash
   python app.py
   ```

5. **Access the application:**
   Open your browser and navigate to **[http://127.0.0.1:5000](http://127.0.0.1:5000)**.

---

## 🛠️ Technology Stack

* **Backend**: Python (Flask)
* **Feed Parser**: XML ElementTree parsing with regex-based division
* **Frontend**: Vanilla HTML5, CSS3 Custom Properties, and Vanilla ES6 JavaScript (No bloated external libraries or framework dependencies)
* **Fonts**: *Plus Jakarta Sans* (Body) and *Space Grotesk* (Headers/Monospaced)
