import React, { useState } from 'react';
import { Button } from './Button';
import { Lock, ExternalLink } from 'lucide-react';

interface ApiKeyGuardProps {
  children: React.ReactNode;
  message?: string;
}

export const ApiKeyGuard: React.FC<ApiKeyGuardProps> = ({ children, message }) => {
  const [hasKey, setHasKey] = useState(false);
  const [checking, setChecking] = useState(false);

  const checkKey = async () => {
    setChecking(true);
    try {
      const win = window as any;
      if (win.aistudio && win.aistudio.hasSelectedApiKey) {
        const selected = await win.aistudio.hasSelectedApiKey();
        if (selected) {
          setHasKey(true);
        } else {
            await win.aistudio.openSelectKey();
            // Race condition mitigation: assume success if dialog opens/closes without error
            setHasKey(true);
        }
      } else {
        // Fallback for dev environments without the special window object
        console.warn("window.aistudio not found, proceeding...");
        setHasKey(true);
      }
    } catch (e) {
      console.error("API Key selection failed", e);
    } finally {
      setChecking(false);
    }
  };

  if (hasKey) {
    return <>{children}</>;
  }

  return (
    <div className="flex flex-col items-center justify-center p-8 bg-slate-900/50 border border-slate-700 rounded-xl text-center">
      <div className="bg-indigo-900/30 p-4 rounded-full mb-4">
        <Lock className="w-8 h-8 text-indigo-400" />
      </div>
      <h3 className="text-lg font-semibold text-white mb-2">Access Required</h3>
      <p className="text-slate-400 mb-6 max-w-md">
        {message || "To use this advanced feature, you need to connect your own paid Google Cloud Project API key."}
      </p>
      
      <Button onClick={checkKey} isLoading={checking}>
        Connect API Key
      </Button>
      
      <a 
        href="https://ai.google.dev/gemini-api/docs/billing" 
        target="_blank" 
        rel="noopener noreferrer"
        className="mt-4 flex items-center text-xs text-slate-500 hover:text-indigo-400 transition-colors"
      >
        Learn about billing <ExternalLink className="w-3 h-3 ml-1" />
      </a>
    </div>
  );
};