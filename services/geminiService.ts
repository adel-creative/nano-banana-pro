import { GoogleGenAI, Modality } from "@google/genai";
import { AspectRatio, ImageSize, VideoAspectRatio, ChatConfig } from "../types";

// Helper to get AI instance, ensuring key is fresh if updated via UI
const getAi = () => new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

// --- Image Editing ---
export const editImageWithGemini = async (
  imageBase64: string,
  mimeType: string,
  prompt: string
): Promise<string | null> => {
  try {
    const ai = getAi();
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          { inlineData: { data: imageBase64, mimeType: mimeType } },
          { text: prompt },
        ],
      },
    });

    const candidates = response.candidates;
    if (candidates && candidates.length > 0) {
      const parts = candidates[0].content.parts;
      for (const part of parts) {
        if (part.inlineData && part.inlineData.data) {
          return `data:image/png;base64,${part.inlineData.data}`;
        }
      }
    }
    return null;
  } catch (error) {
    console.error("Gemini Edit Error:", error);
    throw error;
  }
};

// --- Image Generation ---
export const generateImageWithGemini = async (
  prompt: string,
  aspectRatio: AspectRatio,
  size: ImageSize
): Promise<string | null> => {
  const ai = getAi();
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-image-preview',
    contents: { parts: [{ text: prompt }] },
    config: {
      imageConfig: {
        aspectRatio: aspectRatio,
        imageSize: size
      }
    },
  });

  const parts = response.candidates?.[0]?.content?.parts;
  if (parts) {
    for (const part of parts) {
      if (part.inlineData && part.inlineData.data) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
  }
  return null;
};

// --- Video Generation (Veo) ---
export const generateVideoWithVeo = async (
  prompt: string,
  aspectRatio: VideoAspectRatio,
  imageBase64?: string,
  mimeType?: string
): Promise<string> => {
  const ai = getAi();
  
  let operation;
  const config = {
    numberOfVideos: 1,
    resolution: '720p', // standard for preview
    aspectRatio: aspectRatio
  };

  if (imageBase64 && mimeType) {
    operation = await ai.models.generateVideos({
      model: 'veo-3.1-fast-generate-preview',
      prompt: prompt || "Animate this image",
      image: { imageBytes: imageBase64, mimeType },
      config
    });
  } else {
    operation = await ai.models.generateVideos({
      model: 'veo-3.1-fast-generate-preview',
      prompt: prompt,
      config
    });
  }

  // Poll for completion
  while (!operation.done) {
    await new Promise(resolve => setTimeout(resolve, 5000));
    operation = await ai.operations.getVideosOperation({ operation: operation });
  }

  const videoUri = operation.response?.generatedVideos?.[0]?.video?.uri;
  if (!videoUri) throw new Error("Video generation failed.");
  
  // Fetch the actual video bytes
  const response = await fetch(`${videoUri}&key=${process.env.API_KEY}`);
  const blob = await response.blob();
  return URL.createObjectURL(blob);
};

// --- Analysis (Image/Video) ---
export const analyzeMedia = async (
  prompt: string,
  mediaBase64: string,
  mimeType: string,
  isVideo: boolean = false
) => {
  const ai = getAi();
  const model = 'gemini-3-pro-preview';
  
  const response = await ai.models.generateContent({
    model,
    contents: {
      parts: [
        { inlineData: { data: mediaBase64, mimeType: mimeType } },
        { text: prompt || (isVideo ? "Analyze this video." : "Analyze this image.") }
      ]
    }
  });
  
  return response.text;
};

// --- Chat & Search/Maps ---
export const chatWithGemini = async function* (
  message: string,
  history: any[],
  config: ChatConfig,
  attachment?: { base64: string, mimeType: string }
) {
  const ai = getAi();
  
  const tools: any[] = [];
  if (config.useSearch) tools.push({ googleSearch: {} });
  if (config.useMaps) tools.push({ googleMaps: {} });

  const modelConfig: any = { tools };
  if (config.useThinking) {
    modelConfig.thinkingConfig = { thinkingBudget: 32768 };
    // Thinking requires gemini-3-pro-preview
  }

  // Prepare chat
  const chat = ai.chats.create({
    model: config.model,
    history: history,
    config: modelConfig
  });

  // Handle message content
  let content: any = message;
  if (attachment) {
    content = {
      parts: [
        { inlineData: { data: attachment.base64, mimeType: attachment.mimeType } },
        { text: message }
      ]
    };
  }

  const result = await chat.sendMessageStream({ message: content });
  
  for await (const chunk of result) {
    yield chunk;
  }
};

// --- Audio Transcription ---
export const transcribeAudio = async (base64Audio: string, mimeType: string) => {
  const ai = getAi();
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: {
      parts: [
        { inlineData: { data: base64Audio, mimeType: mimeType } },
        { text: "Transcribe this audio exactly." }
      ]
    }
  });
  return response.text;
};

// --- Text to Speech ---
export const generateSpeech = async (text: string, voiceName: string = 'Kore') => {
  const ai = getAi();
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-preview-tts',
    contents: [{ parts: [{ text }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName }
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) throw new Error("No audio generated");
  return base64Audio;
};
