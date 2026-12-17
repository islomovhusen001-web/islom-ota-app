import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from './firebase';

async function compressImageFile(
  file: File,
  maxWidth: number,
  maxHeight: number,
  quality = 0.82
): Promise<{ blob: Blob; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Rasmni o‘qib bo‘lmadi.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Rasm formati qo‘llab-quvvatlanmaydi.'));
      img.onload = () => {
        let { width, height } = img;
        const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas kontekstini yaratib bo‘lmadi.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Rasmni siqib bo‘lmadi.'));
              return;
            }
            resolve({ blob, dataUrl });
          },
          'image/jpeg',
          quality
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadCafeImage(
  file: File,
  folder: 'dishes' | 'branding' | 'rooms',
  id: string
): Promise<{ url: string; source: 'firebase-storage' | 'compressed-cloud' }> {
  const maxDim = folder === 'branding' ? 420 : 720;
  const { blob, dataUrl } = await compressImageFile(file, maxDim, maxDim, 0.8);

  try {
    const storageRef = ref(storage, `islom_ota/${folder}/${id}_${Date.now()}.jpg`);
    const uploadTask = uploadBytes(storageRef, blob, {
      contentType: 'image/jpeg',
    });

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Storage timeout')), 7000)
    );

    await Promise.race([uploadTask, timeoutPromise]);
    const downloadUrl = await getDownloadURL(storageRef);
    return { url: downloadUrl, source: 'firebase-storage' };
  } catch {
    // Fallback to compact JPEG data URL strictly bounded below Firestore rules limit (250,000 chars)
    if (dataUrl.length <= 240000) {
      return { url: dataUrl, source: 'compressed-cloud' };
    }
    const smaller = await compressImageFile(file, 480, 480, 0.65);
    if (smaller.dataUrl.length > 240000) {
      throw new Error('Rasm hajmi juda katta. Kichikroq rasm tanlang.');
    }
    return { url: smaller.dataUrl, source: 'compressed-cloud' };
  }
}
