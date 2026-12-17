import webview
import os
import sys
import shutil
import json
import zipfile
import urllib.request

# ==========================================
# KONFIGURASI (Sesuaikan jika nama repo berbeda)
# ==========================================
APP_NAME = "BahasaMaster 6 SD"
INITIAL_VERSION = "4.3"
VERSION_URL = "https://raw.githubusercontent.com/BimbinganBelajarapp/bahasamaster-6-sd-pc/main/version.json"

# Lokasi penyimpanan lokal di Windows (AppData/Local/BahasaMaster6SD)
APP_DATA_DIR = os.path.join(os.environ.get('LOCALAPPDATA', os.path.expanduser('~')), 'BahasaMaster6SD')
LOCAL_WWW = os.path.join(APP_DATA_DIR, 'www')
LOCAL_VER_FILE = os.path.join(APP_DATA_DIR, 'version.txt')
WEBVIEW_DATA_DIR = os.path.join(APP_DATA_DIR, 'webview_data')

def get_bundled_www():
    if getattr(sys, 'frozen', False):
        return os.path.join(sys._MEIPASS, 'www')
    return os.path.join(os.path.dirname(os.path.abspath(__file__)), 'www')

def init_local_files():
    """Salin file bawaan ke folder lokal saat pertama kali dijalankan."""
    if not os.path.exists(LOCAL_WWW) or not os.path.exists(os.path.join(LOCAL_WWW, 'index.html')):
        os.makedirs(APP_DATA_DIR, exist_ok=True)
        if os.path.exists(LOCAL_WWW):
            shutil.rmtree(LOCAL_WWW)
        shutil.copytree(get_bundled_www(), LOCAL_WWW)
        with open(LOCAL_VER_FILE, 'w', encoding='utf-8') as f:
            f.write(INITIAL_VERSION)

def find_extracted_root(temp_dir):
    """Dukung ZIP yang isinya langsung index.html maupun terbungkus 1 folder (mis. www/)."""
    if os.path.exists(os.path.join(temp_dir, 'index.html')):
        return temp_dir
    for entry in os.listdir(temp_dir):
        sub = os.path.join(temp_dir, entry)
        if os.path.isdir(sub) and os.path.exists(os.path.join(sub, 'index.html')):
            return sub
    return None

def check_ota_update():
    """Cek versi terbaru di GitHub. Jika offline, langsung lewati."""
    try:
        local_ver = INITIAL_VERSION
        if os.path.exists(LOCAL_VER_FILE):
            with open(LOCAL_VER_FILE, 'r', encoding='utf-8') as f:
                local_ver = f.read().strip()

        req = urllib.request.Request(VERSION_URL, headers={'Cache-Control': 'no-cache'})
        with urllib.request.urlopen(req, timeout=4) as response:
            data = json.loads(response.read().decode('utf-8'))

        remote_ver = str(data.get('version', '')).strip()
        zip_url = data.get('url', '')

        if remote_ver and zip_url and remote_ver != local_ver:
            zip_path = os.path.join(APP_DATA_DIR, 'update.zip')
            urllib.request.urlretrieve(zip_url, zip_path)

            temp_dir = os.path.join(APP_DATA_DIR, 'www_temp')
            if os.path.exists(temp_dir):
                shutil.rmtree(temp_dir)
            os.makedirs(temp_dir, exist_ok=True)

            with zipfile.ZipFile(zip_path, 'r') as zip_ref:
                zip_ref.extractall(temp_dir)

            extracted_root = find_extracted_root(temp_dir)
            if extracted_root:
                if os.path.exists(LOCAL_WWW):
                    shutil.rmtree(LOCAL_WWW)
                shutil.move(extracted_root, LOCAL_WWW)
                with open(LOCAL_VER_FILE, 'w', encoding='utf-8') as f:
                    f.write(remote_ver)

            if os.path.exists(temp_dir):
                shutil.rmtree(temp_dir)
            if os.path.exists(zip_path):
                os.remove(zip_path)
    except Exception:
        # Jika tidak ada internet atau gagal update, tetap jalankan versi lokal
        pass

if __name__ == '__main__':
    init_local_files()
    check_ota_update()
    os.makedirs(WEBVIEW_DATA_DIR, exist_ok=True)

    index_html = os.path.join(LOCAL_WWW, 'index.html')
    webview.create_window(
        title=APP_NAME,
        url=index_html,
        width=1280,
        height=800,
        min_size=(900, 620),
        resizable=True
    )
    try:
        webview.start(private_mode=False, storage_path=WEBVIEW_DATA_DIR)
    except TypeError:
        webview.start()
