async function compressImageFile(
  file: File,
  maxWidth: number,
  maxHeight: number,
  quality = 0.75
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Rasmni o‘qib bo‘lmadi.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Rasm formati qo‘llab-quvvatlanmaydi.'));
      img.onload = () => {
        let { width, height } = img;
        const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas kontekstini yaratib bo‘lmadi.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadCafeImage(
  file: File,
  folder: 'dishes' | 'branding' | 'rooms',
  _id: string
): Promise<{ url: string; source: 'local-storage' }> {
  const maxDim = folder === 'branding' ? 360 : 520;
  let dataUrl = await compressImageFile(file, maxDim, maxDim, 0.74);

  if (dataUrl.length > 200_000) {
    dataUrl = await compressImageFile(file, 400, 400, 0.6);
  }
  if (dataUrl.length > 220_000) {
    throw new Error('Rasm hajmi juda katta. Kichikroq rasm tanlang.');
  }

  return { url: dataUrl, source: 'local-storage' };
}
