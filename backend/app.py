import os
import functools
from flask import Flask, request, jsonify, render_template
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_cors import CORS
import google.generativeai as genai

app = Flask(__name__)

# Inisialisasi Flask-CORS
CORS(app, resources={r"/*": {"origins": "*"}})

# Inisialisasi Flask-Limiter
limiter = Limiter(
    get_remote_address,
    app=app,
    default_limits=["200 per day", "50 per hour"],
    storage_uri="memory://"
)

# Decorator untuk verifikasi X-Visio-Secret header
def require_secret_key(f):
    @functools.wraps(f)
    def decorated_function(*args, **kwargs):
        expected_secret = os.environ.get("VISIO_SECRET_KEY")
        provided_secret = request.headers.get("X-Visio-Secret")
        if not expected_secret or provided_secret != expected_secret:
            return jsonify({"error": "Unauthorized"}), 401
        return f(*args, **kwargs)
    return decorated_function

@app.route('/', methods=['GET'])
def index():
    return render_template('index.html')

@app.route('/demo', methods=['GET'])
def demo():
    return render_template('demo.html')

@app.route('/api/analyze', methods=['POST'])
@require_secret_key
@limiter.limit("10 per minute")
def analyze():
    data = request.get_json()
    if not data or 'image_base64' not in data or 'colorblind_type' not in data:
        return jsonify({"error": "Bad Request. Lengkapi 'image_base64' dan 'colorblind_type'"}), 400

    image_base64 = data['image_base64']
    colorblind_type = data['colorblind_type']

    gemini_api_key = os.environ.get("GEMINI_API_KEY")
    if not gemini_api_key:
        return jsonify({"error": "Internal Server Error. API Key tidak dikonfigurasi."}), 500

    try:
        genai.configure(api_key=gemini_api_key)
        model = genai.GenerativeModel('gemini-2.5-flash')
        
        prompt = f"""Kamu adalah asisten panduan visual yang ramah untuk pengguna dengan kondisi buta warna {colorblind_type}. 
Tugasmu adalah membantu pengguna memahami gambar ini dengan cepat dan praktis. Wajib menjawab HANYA dalam format JSON dengan struktur yang valid:
{{
  "pesan": "Penjelasan singkat untuk pengguna (maksimal 3 kalimat santai dan tidak teknis).",
  "tombol_penting": [
    {{ "teks": "Teks persis dari tombol 1", "label": "Keterangan singkat fungsi tombol (maksimal 3 kata, cth: Beli Barang)" }},
    {{ "teks": "Teks persis dari tombol 2", "label": "Keterangan singkat fungsi tombol (maksimal 3 kata, cth: Klaim Promo)" }}
  ]
}}
Catatan: Identifikasi 1 hingga 3 tombol/tautan/aksi utama yang paling penting di layar. Jika tidak ada, biarkan array `tombol_penting` kosong.
Contoh respons: {{"pesan": "Di layar ini ada promo diskon menarik, yuk lihat opsi belinya.", "tombol_penting": [{{"teks": "Beli Langsung", "label": "Proses Pembelian"}}, {{"teks": "+ Keranjang", "label": "Simpan Barang"}}]}}

Jangan berikan penjelasan tambahan, cukup kembalikan JSON mentah."""
        
        image_part = {
            "mime_type": "image/jpeg",
            "data": image_base64
        }
        
        response = model.generate_content(
            [prompt, image_part],
            generation_config={"response_mime_type": "application/json"}
        )
        
        return jsonify({
            "result": response.text
        }), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=8080)
