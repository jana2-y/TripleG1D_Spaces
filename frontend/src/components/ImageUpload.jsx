import { useState } from 'react';
import { ImagePlus, Link2, X } from 'lucide-react';
import '../styles/coach.css';

// shrinks the picture so it is easy to store as Base64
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
    const [urlInput, setUrlInput] = useState('');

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

    const applyUrl = () => {
        const trimmed = urlInput.trim();
        if (!trimmed) return;
        onChange(trimmed);
        setUrlInput('');
        onError?.(null);
    };

    return (
        <div style={{ display: 'grid', gap: '0.6rem' }}>
            {value ? (
                <div className="coach-upload coach-upload--filled" style={{ backgroundImage: `url("${value}")` }}>
                    <button
                        type="button"
                        className="coach-upload__remove"
                        onClick={() => onChange('')}
                        aria-label="Remove picture"
                    >
                        <X size={16} />
                    </button>
                </div>
            ) : (
                <label className="coach-upload">
                    <ImagePlus size={30} strokeWidth={1.6} />
                    <strong>Click to upload a picture</strong>
                    <span>JPG, PNG or WebP (or paste an image URL below)</span>
                    <input type="file" accept="image/*" onChange={pickImage} hidden />
                </label>
            )}

            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <div style={{ position: 'relative', flex: 1 }}>
                    <Link2
                        size={15}
                        style={{
                            position: 'absolute',
                            left: '0.75rem',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            color: 'var(--muted)',
                            pointerEvents: 'none',
                        }}
                    />
                    <input
                        type="url"
                        className="auth-input"
                        style={{ paddingLeft: '2.2rem', fontSize: '0.84rem' }}
                        placeholder="Or paste an image URL (https://... or data:image/...)"
                        value={urlInput}
                        onChange={(e) => setUrlInput(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                applyUrl();
                            }
                        }}
                    />
                </div>
                <button
                    type="button"
                    className="btn btn--sand"
                    style={{ whiteSpace: 'nowrap', padding: '0.55rem 0.9rem', fontSize: '0.82rem' }}
                    disabled={!urlInput.trim()}
                    onClick={applyUrl}
                >
                    Use URL
                </button>
            </div>
        </div>
    );
}
