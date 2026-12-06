declare module "@elevenlabs/elevenlabs-js" {
  export interface ElevenLabsVoiceSettings {
    stability?: number;
    similarityBoost?: number;
    style?: number;
    useSpeakerBoost?: boolean;
  }

  export interface ElevenLabsConvertOptions {
    text: string;
    modelId?: string;
    languageCode?: string;
    outputFormat?: string;
    voiceSettings?: ElevenLabsVoiceSettings;
  }

  export class ElevenLabsClient {
    constructor(options?: { apiKey?: string });
    textToSpeech: {
      convert(
        voiceId: string,
        options: ElevenLabsConvertOptions
      ): Promise<ReadableStream<Uint8Array>>;
    };
  }
}
