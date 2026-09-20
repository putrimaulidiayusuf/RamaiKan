/**
 * Compresses an image file (JPEG, PNG, WebP) to max dimensions and quality.
 * Reduces raw 5MB-10MB mobile/camera photos down to ~150KB-350KB before transmission,
 * preventing network timeouts, database packet limits, and UI lag.
 */
export async function compressImageToDataUrl(
  file: File,
  maxWidth = 1600,
  maxHeight = 1600,
  quality = 0.82
): Promise<string> {
  // If not an image (e.g. PDF document), fallback to standard FileReader
  if (!file.type.startsWith('image/')) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('Gagal membaca file dokumen'));
      reader.readAsDataURL(file);
    });
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let width = img.width;
      let height = img.height;

      // Scale down proportionally if larger than maximum constraints
      if (width > maxWidth || height > maxHeight) {
        if (width / maxWidth > height / maxHeight) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        } else {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        // Fallback to raw FileReader if canvas 2d context is unavailable
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
        reader.readAsDataURL(file);
        return;
      }

      // Draw and compress image
      ctx.drawImage(img, 0, 0, width, height);

      // Preserve PNG format only if it's already PNG and might have alpha, otherwise JPEG for optimal compression
      const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      try {
        const compressedDataUrl = canvas.toDataURL(outputType, quality);
        resolve(compressedDataUrl);
      } catch {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error('Gagal mengompres gambar'));
        reader.readAsDataURL(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('Gagal memuat gambar'));
      reader.readAsDataURL(file);
    };

    img.src = objectUrl;
  });
}
