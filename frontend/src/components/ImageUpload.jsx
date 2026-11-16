import { ImagePlus, X } from 'lucide-react';
import '../styles/coach.css';

// shrinks the picture so it is easy to store
export const fileToDataUrl = (file, max = 1200) =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = reject;
        reader.onload = () => {
            const img = new Image();
            img.onerror = reject;
            img.onload = () => {
                const scale = Math.min(1, max / Math.max(img.width, img.height));
                const canvas = document.createElement('canvas');
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', 0.82));
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });

export default function ImageUpload({ value, onChange, onError }) {
    const pickImage = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) return onError?.('Please choose an image file.');
        try {
            onChange(await fileToDataUrl(file));
            onError?.(null);
        } catch {
            onError?.('Could not read that image. Try another one.');
        }
    };

    return value ? (
        <div className="coach-upload coach-upload--filled" style={{ backgroundImage: `url(${value})` }}>
            <button type="button" className="coach-upload__remove" onClick={() => onChange('')} aria-label="Remove picture">
                <X size={16} />
            </button>
        </div>
    ) : (
        <label className="coach-upload">
            <ImagePlus size={30} strokeWidth={1.6} />
            <strong>Click to upload a picture</strong>
            <span>JPG or PNG</span>
            <input type="file" accept="image/*" onChange={pickImage} hidden />
        </label>
    );
}