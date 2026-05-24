# Menggunakan base image python:3.9-slim
FROM python:3.9-slim

# Menentukan direktori kerja di dalam container
WORKDIR /app

# Menyalin file requirements.txt dan menginstall dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Menyalin seluruh kode aplikasi
COPY . .

# Mengatur environment variable untuk port Cloud Run (default 8080)
ENV PORT=8080
EXPOSE $PORT

# Menjalankan aplikasi menggunakan gunicorn dengan 1 worker dan 8 thread
# Menggunakan format shell untuk membaca variable environment $PORT
CMD exec gunicorn --bind :$PORT --workers 1 --threads 8 --timeout 0 app:app
