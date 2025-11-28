import React, { useState, useRef, useEffect } from 'react';
import { 
  Sparkles, Image as ImageIcon, Video, Mic, MessageSquare, 
  Wand2, Play, Pause, Send, StopCircle, Upload, MapPin, 
  Search, Brain, Zap, Loader2, Volume2, Globe
} from 'lucide-react';
import { Button } from './components/Button';
import { ImageDisplay } from './components/ImageDisplay';
import { ApiKeyGuard } from './components/ApiKeyGuard';
import { 
  editImageWithGemini, generateImageWithGemini, generateVideoWithVeo, 
  analyzeMedia, chatWithGemini, transcribeAudio, generateSpeech 
} from './services/geminiService';
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { fileToBase64, createPcmBlob, decodePcm, decodeAudioData } from './utils';
import { 
  ImageState, ProcessingState, AspectRatio, ImageSize, 
  VideoAspectRatio, ChatConfig, ChatMessage 
} from './types';

// --- Tab Navigation Component ---
const TabNav = ({ active, onChange }: { active: string, onChange: (v: string) => void }) => (
  <div className="flex justify-center border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm sticky top-16 z-40">
    <div className="flex space-x-1 p-1">
      {[
        { id: 'visual', label: 'Visual Studio', icon: <ImageIcon size={18} /> },
        { id: 'chat', label: 'Intelligence Hub', icon: <MessageSquare size={18} /> },
        { id: 'voice', label: 'Voice Lab', icon: <Mic size={18} /> },
      ].map((tab) => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={`
            flex items-center gap-2 px-4 py-3 rounded-lg font-medium transition-all text-sm
            ${active === tab.id 
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' 
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'}
          `}
        >
          {tab.icon}
          {tab.label}
        </button>
      ))}
    </div>
  </div>
);

// --- VISUAL STUDIO (Image Edit, Gen, Video) ---
const VisualStudio = () => {
  const [mode, setMode] = useState<'edit' | 'gen-image' | 'gen-video'>('edit');
  const [source, setSource] = useState<ImageState>({ file: null, previewUrl: null, base64Data: null, mimeType: 'image/jpeg' });
  const [result, setResult] = useState<string | null>(null);
  const [prompt, setPrompt] = useState('');
  const [status, setStatus] = useState<ProcessingState>({ isLoading: false, error: null, success: false });
  
  // Configs
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(AspectRatio.SQUARE);
  const [imgSize, setImgSize] = useState<ImageSize>(ImageSize.K1);
  const [videoAspect, setVideoAspect] = useState<VideoAspectRatio>(VideoAspectRatio.LANDSCAPE);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      try {
        const data = await fileToBase64(e.target.files[0]);
        setSource({ file: e.target.files[0], previewUrl: data.preview, base64Data: data.base64, mimeType: data.mimeType });
      } catch (err) { console.error(err); }
    }
  };

  const execute = async () => {
    if (!prompt.trim()) return;
    setStatus({ isLoading: true, error: null, success: false });
    setResult(null);

    try {
      let res: string | null = null;
      
      if (mode === 'edit' && source.base64Data) {
        res = await editImageWithGemini(source.base64Data, source.mimeType, prompt);
      } else if (mode === 'gen-image') {
        res = await generateImageWithGemini(prompt, aspectRatio, imgSize);
      } else if (mode === 'gen-video') {
        res = await generateVideoWithVeo(prompt, videoAspect, source.base64Data || undefined, source.mimeType);
      }

      if (res) {
        setResult(res);
        setStatus({ isLoading: false, error: null, success: true });
      } else {
        throw new Error("Generation returned no content.");
      }
    } catch (e: any) {
      setStatus({ isLoading: false, error: e.message || "Operation failed", success: false });
    }
  };

  const isGuardRequired = mode === 'gen-image' || mode === 'gen-video';

  const quickEffects = [
    { label: 'B&W', prompt: 'Convert this image to black and white' },
    { label: 'Sepia', prompt: 'Apply a vintage sepia tone filter' },
    { label: 'Blur BG', prompt: 'Blur the background heavily, keeping the subject in focus' },
    { label: 'Sharpen', prompt: 'Enhance and sharpen the image details' },
    { label: 'Retro', prompt: 'Apply a 90s retro film aesthetic with grain' },
    { label: 'Neon', prompt: 'Apply cyberpunk neon lighting effects' },
    { label: 'Sketch', prompt: 'Convert the image into a pencil sketch' }
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
      {/* Sidebar Controls */}
      <div className="lg:col-span-4 flex flex-col gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Mode</h3>
            <div className="flex flex-wrap gap-2">
                {[
                    {id: 'edit', label: 'Edit Image'}, 
                    {id: 'gen-image', label: 'Gen Image'}, 
                    {id: 'gen-video', label: 'Gen Video'}
                ].map(m => (
                    <button 
                        key={m.id}
                        onClick={() => { setMode(m.id as any); setResult(null); setStatus({isLoading:false, error:null, success:false}); }}
                        className={`flex-1 px-3 py-2 text-xs font-medium rounded-md border ${mode === m.id ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
                    >
                        {m.label}
                    </button>
                ))}
            </div>
        </div>

        {/* Input Section */}
        <div className="flex-1 flex flex-col gap-4">
            {(mode === 'edit' || mode === 'gen-video') && (
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                    <h3 className="text-sm font-semibold text-slate-400 mb-3 uppercase tracking-wider">Reference Image {mode === 'gen-video' && '(Optional)'}</h3>
                    <ImageDisplay 
                        title="Source" 
                        imageSrc={source.previewUrl} 
                        onClear={() => setSource({file:null, previewUrl:null, base64Data:null, mimeType:'image/png'})} 
                        placeholder="Upload source"
                    />
                    {!source.previewUrl && (
                        <label className="mt-3 block w-full p-2 bg-slate-800 border border-slate-700 border-dashed rounded text-center cursor-pointer text-sm text-slate-400 hover:text-white hover:border-indigo-500">
                            Upload File <input type="file" className="hidden" onChange={handleFile} accept="image/*" />
                        </label>
                    )}
                </div>
            )}

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex-1">
                 <h3 className="text-sm font-semibold text-slate-400 mb-3 uppercase tracking-wider">Configuration</h3>
                 
                 {/* Generation Configs */}
                 {mode === 'gen-image' && (
                    <div className="grid grid-cols-2 gap-3 mb-4">
                        <select className="bg-slate-800 text-slate-200 text-sm p-2 rounded border border-slate-700" value={aspectRatio} onChange={e => setAspectRatio(e.target.value as AspectRatio)}>
                            {Object.values(AspectRatio).map(v => <option key={v} value={v}>Aspect: {v}</option>)}
                        </select>
                        <select className="bg-slate-800 text-slate-200 text-sm p-2 rounded border border-slate-700" value={imgSize} onChange={e => setImgSize(e.target.value as ImageSize)}>
                            {Object.values(ImageSize).map(v => <option key={v} value={v}>Size: {v}</option>)}
                        </select>
                    </div>
                 )}
                 {mode === 'gen-video' && (
                     <div className="mb-4">
                         <select className="w-full bg-slate-800 text-slate-200 text-sm p-2 rounded border border-slate-700" value={videoAspect} onChange={e => setVideoAspect(e.target.value as VideoAspectRatio)}>
                            <option value={VideoAspectRatio.LANDSCAPE}>Landscape (16:9)</option>
                            <option value={VideoAspectRatio.PORTRAIT}>Portrait (9:16)</option>
                        </select>
                     </div>
                 )}

                 {/* Quick Effects for Edit Mode */}
                 {mode === 'edit' && (
                     <div className="mb-4">
                         <div className="flex items-center gap-2 mb-2">
                             <Wand2 size={14} className="text-indigo-400" />
                             <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Quick Effects</span>
                         </div>
                         <div className="flex flex-wrap gap-2">
                             {quickEffects.map(fx => (
                                 <button
                                     key={fx.label}
                                     onClick={() => setPrompt(fx.prompt)}
                                     className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded text-xs text-slate-300 transition-colors hover:border-indigo-500/50"
                                 >
                                     {fx.label}
                                 </button>
                             ))}
                         </div>
                     </div>
                 )}

                 <textarea 
                    value={prompt}
                    onChange={e => setPrompt(e.target.value)}
                    placeholder="Describe what you want to create or edit..."
                    className="w-full h-32 bg-slate-950 border border-slate-700 rounded-lg p-3 text-sm text-white resize-none focus:ring-1 focus:ring-indigo-500 mb-4"
                 />

                 {isGuardRequired ? (
                     <ApiKeyGuard>
                         <Button onClick={execute} isLoading={status.isLoading} className="w-full" disabled={!prompt}>
                            {mode === 'gen-video' ? 'Generate Video' : 'Generate Image'}
                         </Button>
                     </ApiKeyGuard>
                 ) : (
                     <Button onClick={execute} isLoading={status.isLoading} className="w-full" disabled={!prompt || (mode === 'edit' && !source.base64Data)}>
                        Edit Image
                     </Button>
                 )}
                 {status.error && <p className="text-red-400 text-xs mt-2">{status.error}</p>}
            </div>
        </div>
      </div>

      {/* Output */}
      <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col">
        <div className="p-4 border-b border-slate-800">
             <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Result</h3>
        </div>
        <div className="flex-1 bg-slate-950 flex items-center justify-center p-6">
            {status.isLoading ? (
                <div className="text-center">
                    <Loader2 className="w-10 h-10 animate-spin text-indigo-500 mx-auto mb-4" />
                    <p className="text-slate-400 animate-pulse">{mode === 'gen-video' ? 'Generating video with Veo (may take a minute)...' : 'Processing...'}</p>
                </div>
            ) : result ? (
                 mode === 'gen-video' ? (
                     <video controls src={result} className="max-w-full max-h-[600px] rounded shadow-lg" />
                 ) : (
                     <img src={result} alt="Result" className="max-w-full max-h-[600px] object-contain rounded shadow-lg" />
                 )
            ) : (
                <div className="text-slate-600 text-center">
                    <Sparkles className="w-12 h-12 mx-auto mb-2 opacity-20" />
                    <p>Ready to create</p>
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

// --- INTELLIGENCE HUB (Chat, Search, Maps, Analysis) ---
const IntelligenceHub = () => {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [config, setConfig] = useState<ChatConfig>({
        useSearch: false, useMaps: false, useThinking: false, model: 'gemini-2.5-flash'
    });
    const [attachment, setAttachment] = useState<ImageState | null>(null);
    const bottomRef = useRef<HTMLDivElement>(null);

    const handleSend = async () => {
        if (!input.trim() && !attachment) return;
        
        const userMsg: ChatMessage = { 
            role: 'user', 
            text: input, 
            image: attachment?.previewUrl || undefined 
        };
        setMessages(prev => [...prev, userMsg]);
        setInput('');
        setLoading(true);

        // Convert history for API
        const history = messages.map(m => ({
            role: m.role,
            parts: [{ text: m.text }] // Simplified history
        }));

        try {
            let fullText = '';
            // If analyzing, use simpler analysis call if no chat history relevant, but prompt asked for chat with analysis.
            // Using chat streaming method for all
            const attachData = attachment?.base64Data ? { base64: attachment.base64Data, mimeType: attachment.mimeType } : undefined;
            
            // Model override logic
            let finalConfig = { ...config };
            if (attachment && !config.useThinking) {
                // Analysis usually requires Pro for best results, or Flash for speed. 
                // User can pick.
            }
            if (config.useThinking) finalConfig.model = 'gemini-3-pro-preview';

            const stream = chatWithGemini(userMsg.text, history, finalConfig, attachData);
            
            // Add placeholder for AI response
            setMessages(prev => [...prev, { role: 'model', text: '' }]);
            
            let groundings: any = null;

            for await (const chunk of stream) {
                if (chunk.text) {
                    fullText += chunk.text;
                    setMessages(prev => {
                        const newArr = [...prev];
                        newArr[newArr.length - 1].text = fullText;
                        return newArr;
                    });
                }
                if (chunk.candidates?.[0]?.groundingMetadata) {
                    groundings = chunk.candidates[0].groundingMetadata;
                    setMessages(prev => {
                        const newArr = [...prev];
                        newArr[newArr.length - 1].groundingMetadata = groundings;
                        return newArr;
                    });
                }
            }
        } catch (e: any) {
            setMessages(prev => [...prev, { role: 'model', text: `Error: ${e.message}` }]);
        } finally {
            setLoading(false);
            setAttachment(null);
        }
    };

    useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

    const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if(e.target.files?.[0]) {
            const data = await fileToBase64(e.target.files[0]);
            setAttachment({ file: e.target.files[0], previewUrl: data.preview, base64Data: data.base64, mimeType: data.mimeType });
        }
    };

    return (
        <div className="flex h-full gap-4">
            {/* Config Sidebar */}
            <div className="w-64 bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col gap-4">
                <h3 className="text-xs font-semibold text-slate-500 uppercase">Configuration</h3>
                
                <div className="space-y-3">
                    <label className="block text-sm text-slate-300">Model</label>
                    <select 
                        className="w-full bg-slate-800 border-slate-700 rounded p-2 text-sm text-white"
                        value={config.model}
                        onChange={e => setConfig({...config, model: e.target.value})}
                    >
                        <option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
                        <option value="gemini-2.5-flash-lite">Gemini 2.5 Flash Lite</option>
                        <option value="gemini-3-pro-preview">Gemini 3.0 Pro</option>
                    </select>

                    <div className="pt-4 border-t border-slate-800 space-y-3">
                        <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
                            <input type="checkbox" checked={config.useSearch} onChange={e => setConfig({...config, useSearch: e.target.checked})} />
                            <Search size={14} className="text-blue-400"/> Google Search
                        </label>
                        <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
                            <input type="checkbox" checked={config.useMaps} onChange={e => setConfig({...config, useMaps: e.target.checked})} />
                            <MapPin size={14} className="text-green-400"/> Google Maps
                        </label>
                        <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
                            <input type="checkbox" checked={config.useThinking} onChange={e => setConfig({...config, useThinking: e.target.checked, model: e.target.checked ? 'gemini-3-pro-preview' : config.model})} />
                            <Brain size={14} className="text-purple-400"/> Thinking Mode
                        </label>
                    </div>

                    {config.useThinking && (
                        <div className="text-xs text-slate-500 bg-slate-800 p-2 rounded">
                            Thinking mode enables deep reasoning with Gemini 3.0 Pro.
                        </div>
                    )}
                </div>
            </div>

            {/* Chat Area */}
            <div className="flex-1 bg-slate-900 border border-slate-800 rounded-xl flex flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {messages.length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center text-slate-600">
                            <MessageSquare className="w-12 h-12 mb-3 opacity-20" />
                            <p>Start a conversation...</p>
                        </div>
                    )}
                    {messages.map((m, i) => (
                        <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[80%] rounded-xl p-3 ${m.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-200'}`}>
                                {m.image && <img src={m.image} alt="attachment" className="max-h-48 rounded mb-2" />}
                                <div className="whitespace-pre-wrap text-sm">{m.text}</div>
                                {m.groundingMetadata?.groundingChunks && (
                                    <div className="mt-2 pt-2 border-t border-white/10 text-xs">
                                        <div className="font-semibold mb-1 flex items-center gap-1"><Globe size={10}/> Sources:</div>
                                        {m.groundingMetadata.groundingChunks.map((chunk: any, idx: number) => {
                                            if (chunk.web?.uri) return <a key={idx} href={chunk.web.uri} target="_blank" className="block text-blue-300 hover:underline truncate">{chunk.web.title || chunk.web.uri}</a>;
                                            return null;
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                    {loading && <div className="flex justify-start"><div className="bg-slate-800 rounded-xl p-3 text-slate-400 text-sm animate-pulse">Thinking...</div></div>}
                    <div ref={bottomRef} />
                </div>

                <div className="p-4 bg-slate-950 border-t border-slate-800">
                    {attachment && (
                        <div className="flex items-center gap-2 mb-2 p-2 bg-slate-800 rounded-lg w-fit">
                            <img src={attachment.previewUrl!} className="w-8 h-8 rounded object-cover" alt="prev" />
                            <button onClick={() => setAttachment(null)} className="text-slate-400 hover:text-white">x</button>
                        </div>
                    )}
                    <div className="flex gap-2">
                        <label className="p-3 hover:bg-slate-800 rounded-lg cursor-pointer text-slate-400 hover:text-indigo-400 transition-colors">
                            <Upload size={20} />
                            <input type="file" className="hidden" onChange={handleFile} accept="image/*,video/*" />
                        </label>
                        <input 
                            value={input}
                            onChange={e => setInput(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
                            placeholder="Ask Gemini..."
                            className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-4 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                        <Button onClick={handleSend} disabled={loading || (!input && !attachment)} className="!px-3">
                            <Send size={18} />
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
};

// --- VOICE LAB (Live, TTS, Transcribe) ---
const VoiceLab = () => {
    const [tab, setTab] = useState<'live'|'tts'|'transcribe'>('live');

    // Live API State
    const [connected, setConnected] = useState(false);
    const [audioContext, setAudioContext] = useState<AudioContext | null>(null);
    const sessionRef = useRef<Promise<any> | null>(null);
    
    // TTS State
    const [ttsText, setTtsText] = useState('');
    const [generatedAudio, setGeneratedAudio] = useState<string | null>(null);
    const [ttsLoading, setTtsLoading] = useState(false);

    // Transcribe State
    const [transcribeFile, setTranscribeFile] = useState<File|null>(null);
    const [transcription, setTranscription] = useState('');
    const [transcribing, setTranscribing] = useState(false);

    // Live API Helper
    const toggleLive = async () => {
        if (connected) {
            // Hard reload to disconnect properly as close method is not fully exposed in example type
            window.location.reload(); 
            return;
        }

        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
        const outCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        setAudioContext(ctx);

        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

        const sessionPromise = ai.live.connect({
            model: 'gemini-2.5-flash-native-audio-preview-09-2025',
            callbacks: {
                onopen: () => {
                    setConnected(true);
                    const source = ctx.createMediaStreamSource(stream);
                    const processor = ctx.createScriptProcessor(4096, 1, 1);
                    processor.onaudioprocess = (e) => {
                        const input = e.inputBuffer.getChannelData(0);
                        const blob = createPcmBlob(input);
                        sessionPromise.then(sess => sess.sendRealtimeInput({ media: blob }));
                    };
                    source.connect(processor);
                    processor.connect(ctx.destination);
                },
                onmessage: async (msg: LiveServerMessage) => {
                    const audioData = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                    if (audioData) {
                        const buffer = await decodeAudioData(decodePcm(audioData), outCtx, 24000, 1);
                        const source = outCtx.createBufferSource();
                        source.buffer = buffer;
                        source.connect(outCtx.destination);
                        source.start();
                    }
                },
                onclose: () => setConnected(false),
                onerror: (e) => console.error(e)
            },
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } }
            }
        });
        sessionRef.current = sessionPromise;
    };

    const handleTts = async () => {
        if(!ttsText) return;
        setTtsLoading(true);
        try {
            const b64 = await generateSpeech(ttsText);
            // Add header for standard WAV player or assume raw pcm? 
            // The service returns raw PCM usually from 'generateContent' unless specified.
            // Actually, for generateContent with Modality.AUDIO, it returns raw base64. 
            // To play it easily in browser <audio>, we need to wrap it or decode it.
            // For simplicity, let's just decode and play immediately using AudioContext or try to create a blob.
            // The example code used AudioContext decoding. Let's do that for "Preview".
            setGeneratedAudio(b64);
            
            // Play immediately
            const ctx = new AudioContext({sampleRate: 24000});
            const buffer = await decodeAudioData(decodePcm(b64), ctx, 24000, 1);
            const source = ctx.createBufferSource();
            source.buffer = buffer;
            source.connect(ctx.destination);
            source.start();

        } catch(e) { console.error(e); }
        setTtsLoading(false);
    };

    const handleTranscribe = async () => {
        if(!transcribeFile) return;
        setTranscribing(true);
        try {
            const data = await fileToBase64(transcribeFile);
            const text = await transcribeAudio(data.base64, data.mimeType);
            setTranscription(text || "No transcription.");
        } catch(e) { setTranscription("Error transcribing."); }
        setTranscribing(false);
    };

    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 h-full">
            <div className="md:col-span-1 bg-slate-900 border border-slate-800 rounded-xl p-2 space-y-1">
                {['live','tts','transcribe'].map(t => (
                    <button key={t} onClick={() => setTab(t as any)} className={`w-full text-left px-4 py-3 rounded-lg capitalize ${tab === t ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-800'}`}>
                        {t === 'live' ? 'Live Conversation' : t === 'tts' ? 'Text to Speech' : 'Transcribe Audio'}
                    </button>
                ))}
            </div>

            <div className="md:col-span-3 bg-slate-900 border border-slate-800 rounded-xl p-8 flex flex-col items-center justify-center">
                {tab === 'live' && (
                    <div className="text-center space-y-8">
                        <div className={`w-32 h-32 rounded-full flex items-center justify-center transition-all duration-500 ${connected ? 'bg-red-500/20 shadow-[0_0_50px_rgba(239,68,68,0.3)]' : 'bg-slate-800'}`}>
                            <Mic className={`w-12 h-12 ${connected ? 'text-red-500 animate-pulse' : 'text-slate-500'}`} />
                        </div>
                        <h2 className="text-2xl font-light text-white">{connected ? 'Listening...' : 'Start a real-time voice chat'}</h2>
                        <Button onClick={toggleLive} variant={connected ? 'danger' : 'primary'} className="min-w-[200px]">
                            {connected ? 'End Session' : 'Connect'}
                        </Button>
                        <p className="text-xs text-slate-500 max-w-sm mx-auto">
                            Uses Gemini 2.5 Flash Native Audio. 
                            <br/>Requires microphone access. Audio is streamed in real-time.
                        </p>
                    </div>
                )}

                {tab === 'tts' && (
                    <div className="w-full max-w-lg space-y-4">
                        <h3 className="text-lg font-medium text-white mb-4">Text to Speech</h3>
                        <textarea 
                            value={ttsText} onChange={e => setTtsText(e.target.value)}
                            placeholder="Enter text to speak..."
                            className="w-full h-32 bg-slate-950 border border-slate-700 rounded-lg p-3 text-white"
                        />
                        <Button onClick={handleTts} isLoading={ttsLoading} className="w-full" icon={<Volume2 size={16}/>}>
                            Generate Speech
                        </Button>
                        {generatedAudio && <p className="text-green-400 text-sm text-center">Audio generated & played!</p>}
                    </div>
                )}

                {tab === 'transcribe' && (
                    <div className="w-full max-w-lg space-y-6">
                        <h3 className="text-lg font-medium text-white">Audio Transcription</h3>
                        <div className="border-2 border-dashed border-slate-700 rounded-xl p-8 text-center bg-slate-950/50">
                            <input type="file" id="audio-file" className="hidden" accept="audio/*" onChange={e => setTranscribeFile(e.target.files?.[0] || null)} />
                            <label htmlFor="audio-file" className="cursor-pointer block">
                                <Upload className="w-10 h-10 text-slate-500 mx-auto mb-2" />
                                <span className="text-slate-300">{transcribeFile ? transcribeFile.name : 'Upload Audio File'}</span>
                            </label>
                        </div>
                        <Button onClick={handleTranscribe} isLoading={transcribing} disabled={!transcribeFile} className="w-full">
                            Transcribe
                        </Button>
                        {transcription && (
                            <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 max-h-60 overflow-y-auto">
                                <p className="text-slate-300 whitespace-pre-wrap">{transcription}</p>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

// --- MAIN APP ---
const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState('visual');

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-sans selection:bg-indigo-500/30">
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-gradient-to-br from-indigo-600 to-purple-600 p-2 rounded-lg">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
              Nano Banana Pro
            </h1>
          </div>
          <div className="text-xs font-medium px-3 py-1 bg-slate-800 text-slate-400 rounded-full border border-slate-700">
             Multi-Modal AI
          </div>
        </div>
      </header>

      <TabNav active={activeTab} onChange={setActiveTab} />

      <main className="max-w-7xl mx-auto px-4 py-6 min-h-[calc(100vh-8rem)]">
        {activeTab === 'visual' && <VisualStudio />}
        {activeTab === 'chat' && <IntelligenceHub />}
        {activeTab === 'voice' && <VoiceLab />}
      </main>
    </div>
  );
};

export default App;