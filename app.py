import os
import re
import json
import time
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

FEED_URL = 'https://docs.cloud.google.com/feeds/bigquery-release-notes.xml'
CACHE_FILE = 'feed_cache.json'
CACHE_DURATION_SECONDS = 3600  # Cache for 1 hour by default unless forced

def parse_release_content(title_date, updated_date, content_html, entry_id):
    """
    Parses the entry content html, splitting it by <h3> tags 
    to extract separate features, changes, etc.
    """
    if not content_html:
        return []
        
    parts = re.split(r'<h3>(.*?)</h3>', content_html)
    if len(parts) < 3:
        # If there are no <h3> tags, treat the entire content as one general update
        # Strip simple tags or clean up if needed
        return [{
            'id': f"{entry_id}-0",
            'date': title_date,
            'updated': updated_date,
            'type': 'General',
            'content': content_html.strip()
        }]
    
    sub_updates = []
    # parts[0] is the text before the first <h3>, which is usually empty.
    # parts[idx] is the tag header (e.g. Feature, Change)
    # parts[idx+1] is the content block following it
    for idx in range(1, len(parts), 2):
        if idx + 1 < len(parts):
            up_type = parts[idx].strip()
            up_body = parts[idx+1].strip()
            
            # Generate a stable sub-id
            # entry_id is usually a tag or urn, e.g. "tag:google.com,2016:bigquery-release-notes#June_29_2026"
            # We sanitize and append the index
            sanitized_type = re.sub(r'[^a-zA-Z0-9]', '', up_type).lower()
            sub_id = f"{entry_id}-{sanitized_type}-{idx}"
            
            sub_updates.append({
                'id': sub_id,
                'date': title_date,
                'updated': updated_date,
                'type': up_type,
                'content': up_body
            })
    return sub_updates

def fetch_and_parse_feed():
    """
    Fetches the BigQuery release notes XML feed and parses it.
    """
    headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
    req = urllib.request.Request(FEED_URL, headers=headers)
    
    with urllib.request.urlopen(req, timeout=15) as response:
        xml_data = response.read()
        
    root = ET.fromstring(xml_data)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = root.findall('atom:entry', ns)
    all_updates = []
    
    for entry in entries:
        title = entry.find('atom:title', ns)
        title_text = title.text if title is not None else "Unknown Date"
        
        updated = entry.find('atom:updated', ns)
        updated_text = updated.text if updated is not None else ""
        
        content_el = entry.find('atom:content', ns)
        content_html = content_el.text if content_el is not None else ""
        
        id_el = entry.find('atom:id', ns)
        entry_id = id_el.text if id_el is not None else title_text
        
        sub_items = parse_release_content(title_text, updated_text, content_html, entry_id)
        all_updates.extend(sub_items)
        
    return {
        'last_fetched': time.time(),
        'updates': all_updates
    }

def get_feed_data(force_refresh=False):
    """
    Retrieves feed data from cache or fetches it if expired or forced.
    """
    now = time.time()
    
    if not force_refresh and os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE, 'r', encoding='utf-8') as f:
                cached_data = json.load(f)
                
            # Check if cache is still fresh
            if now - cached_data.get('last_fetched', 0) < CACHE_DURATION_SECONDS:
                return cached_data, False  # Data, is_fresh_fetch=False
        except Exception:
            pass  # Fall back to fetching if cache reading fails
            
    # Fetch fresh data
    fresh_data = fetch_and_parse_feed()
    
    # Save to cache
    try:
        with open(CACHE_FILE, 'w', encoding='utf-8') as f:
            json.dump(fresh_data, f, ensure_ascii=False, indent=2)
    except Exception as e:
        print("Error writing cache:", e)
        
    return fresh_data, True

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        data, is_fresh = get_feed_data(force_refresh)
        return jsonify({
            'success': True,
            'last_fetched': data['last_fetched'],
            'is_fresh': is_fresh,
            'count': len(data['updates']),
            'updates': data['updates']
        })
    except Exception as e:
        # If forced refresh fails, try to return cached data anyway
        if force_refresh and os.path.exists(CACHE_FILE):
            try:
                with open(CACHE_FILE, 'r', encoding='utf-8') as f:
                    cached_data = json.load(f)
                return jsonify({
                    'success': True,
                    'last_fetched': cached_data['last_fetched'],
                    'is_fresh': False,
                    'count': len(cached_data['updates']),
                    'updates': cached_data['updates'],
                    'warning': f"Failed to fetch fresh data: {str(e)}. Displaying cached data."
                })
            except Exception:
                pass
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    # Default Flask runs on port 5000
    app.run(debug=True, host='127.0.0.1', port=5000)
