import React from 'react';
import { Image as ImageIcon, Download, X } from 'lucide-react';

interface ImageDisplayProps {
  title: string;
  imageSrc: string | null;
  placeholder?: string;
  onClear?: () => void;
  isResult?: boolean;
}

export const ImageDisplay: React.FC<ImageDisplayProps> = ({ 
  title, 
  imageSrc, 
  placeholder = "No image selected", 
  onClear,
  isResult = false
}) => {
  
  const handleDownload = () => {
    if (!imageSrc) return;
    const link = document.createElement('a');
    link.href = imageSrc;
    link.download = `edited-image-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex flex-col w-full h-full bg-slate-800 rounded-xl border border-slate-700 overflow-hidden shadow-xl">
      <div className="flex items-center justify-between px-4 py-3 bg-slate-800/50 border-b border-slate-700">
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
          {isResult ? <span className="w-2 h-2 rounded-full bg-indigo-500"></span> : <span className="w-2 h-2 rounded-full bg-slate-500"></span>}
          {title}
        </h3>
        <div className="flex gap-2">
            {imageSrc && isResult && (
                <button 
                onClick={handleDownload}
                className="p-1.5 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-indigo-400 transition-colors"
                title="Download Image"
                >
                <Download size={16} />
                </button>
            )}
            {imageSrc && onClear && (
                <button 
                onClick={onClear}
                className="p-1.5 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-red-400 transition-colors"
                title="Clear Image"
                >
                <X size={16} />
                </button>
            )}
        </div>
      </div>
      
      <div className="relative flex-1 min-h-[300px] md:min-h-[400px] bg-slate-900/50 flex items-center justify-center p-4">
        {imageSrc ? (
          <img 
            src={imageSrc} 
            alt={title} 
            className="max-w-full max-h-full object-contain rounded-lg shadow-md"
          />
        ) : (
          <div className="text-center text-slate-500">
            <div className="bg-slate-800 p-4 rounded-full inline-block mb-3">
                <ImageIcon size={32} />
            </div>
            <p className="text-sm">{placeholder}</p>
          </div>
        )}
      </div>
    </div>
  );
};
