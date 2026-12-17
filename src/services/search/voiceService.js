import { AppError } from "../../utils/AppError.js";
import { searchByNaturalLanguage } from "./naturalLanguageParser.js";

const GENERIC_AUDIO_NAMES = new Set([
  "audio",
  "voice",
  "test",
  "sample",
  "recording",
  "enregistrement",
]);

/**
 * Valide les magic bytes d'un buffer audio (WAV, MP3, OGG, FLAC, M4A/MP4)
 */
export const validateAudioMagicBytes = (buffer) => {
  if (!buffer || buffer.length < 4) return false;

  // WAV: RIFF....WAVE
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WAVE"
  ) {
    return true;
  }

  // MP3: ID3 ou frame sync MPEG (0xFF 0xFB / 0xFF 0xF3 / 0xFF 0xF2)
  if (buffer.subarray(0, 3).toString("ascii") === "ID3") {
    return true;
  }
  if (
    buffer[0] === 0xff &&
    (buffer[1] === 0xfb || buffer[1] === 0xf3 || buffer[1] === 0xf2)
  ) {
    return true;
  }

  // OGG: OggS
  if (buffer.subarray(0, 4).toString("ascii") === "OggS") {
    return true;
  }

  // FLAC: fLaC
  if (buffer.subarray(0, 4).toString("ascii") === "fLaC") {
    return true;
  }

  // M4A / MP4: ftyp à l'offset 4
  if (
    buffer.length >= 8 &&
    buffer.subarray(4, 8).toString("ascii") === "ftyp"
  ) {
    return true;
  }

  return false;
};

/**
 * Implémentation Noop pour la transcription audio
 */
export class NoopTranscriptionProvider {
  async transcribe(buffer, mimeType, language) {
    throw new AppError("TRANSCRIPTION_NOT_CONFIGURED");
  }
}

/**
 * Implémentation Mock / Démo gratuit pour la transcription audio
 */
export class MockTranscriptionProvider {
  async transcribe(buffer, mimeType, language = "fr", originalName = "") {
    if (originalName && typeof originalName === "string") {
      const withoutExt = originalName.replace(/\.[^/.]+$/, "");
      const tokens = withoutExt
        .replace(/[_-]+/g, " ")
        .trim()
        .split(/\s+/)
        .filter(
          (word) =>
            word.length >= 2 && !GENERIC_AUDIO_NAMES.has(word.toLowerCase()),
        );

      if (tokens.length > 0) {
        return tokens.join(" ");
      }
    }

    return language === "en" ? "black bag" : "sac noir";
  }
}

const GROQ_TRANSCRIPTION_URL =
  "https://api.groq.com/openai/v1/audio/transcriptions";
const GROQ_WHISPER_MODEL = "whisper-large-v3-turbo";
const GROQ_TIMEOUT_MS = 10000;

/**
 * Implémentation Groq Whisper pour la transcription audio réelle (avec secours Mock)
 */
export class GroqTranscriptionProvider {
  constructor() {
    this.lastProviderUsed = "groq";
  }

  async transcribe(buffer, mimeType, language = "fr", originalName = "") {
    const apiKey = process.env.GROQ_API_KEY;
    const strict = process.env.TRANSCRIPTION_STRICT === "true";

    if (!apiKey) {
      if (strict) {
        throw new AppError("TRANSCRIPTION_NOT_CONFIGURED");
      }
      this.lastProviderUsed = "mock";
      return new MockTranscriptionProvider().transcribe(
        buffer,
        mimeType,
        language,
        originalName,
      );
    }

    const formData = new FormData();
    formData.append(
      "file",
      new Blob([buffer], { type: mimeType || "audio/wav" }),
      originalName || "audio.wav",
    );
    formData.append("model", GROQ_WHISPER_MODEL);
    formData.append("response_format", "json");
    if (language) {
      formData.append("language", language);
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), GROQ_TIMEOUT_MS);

    try {
      const res = await fetch(GROQ_TRANSCRIPTION_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        body: formData,
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`Groq API HTTP ${res.status} ${res.statusText}`);
      }

      const data = await res.json();
      const text = typeof data?.text === "string" ? data.text.trim() : "";
      if (!text) {
        throw new Error("Réponse Groq vide");
      }

      this.lastProviderUsed = "groq";
      return text;
    } catch (err) {
      console.warn(
        `[VoiceService] Échec Groq Whisper (${err.message}), bascule vers MockTranscriptionProvider`,
      );
      if (strict) {
        throw new AppError("SERVICE_UNAVAILABLE", [
          { field: "audio", message: err.message },
        ]);
      }
      this.lastProviderUsed = "mock";
      return new MockTranscriptionProvider().transcribe(
        buffer,
        mimeType,
        language,
        originalName,
      );
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

/**
 * Fabrique de fournisseur de transcription selon l'environnement
 */
export const getTranscriptionProvider = () => {
  const providerType = (
    process.env.TRANSCRIPTION_PROVIDER || "mock"
  ).toLowerCase();
  switch (providerType) {
    case "noop":
    case "none":
      return new NoopTranscriptionProvider();
    case "groq":
      return process.env.GROQ_API_KEY
        ? new GroqTranscriptionProvider()
        : new MockTranscriptionProvider();
    case "mock":
    default:
      return new MockTranscriptionProvider();
  }
};

/**
 * Traite une requête de recherche vocale
 */
export const processVoiceSearch = async ({ file, body = {}, user = {} }) => {
  let transcript = body.transcript ? body.transcript.trim() : null;
  let transcriptionProvider = null;

  // 1. Si aucun transcript n'est fourni, on valide et on transcrit le fichier audio
  if (!transcript) {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new AppError("VALIDATION_ERROR", [
        { field: "audio", code: "FIELD_REQUIRED" },
      ]);
    }

    if (!validateAudioMagicBytes(file.buffer)) {
      throw new AppError("VALIDATION_ERROR", [
        {
          field: "audio",
          code: "FIELD_INVALID_FORMAT",
          message: "Signature audio invalide ou fichier corrompu",
        },
      ]);
    }

    const provider = getTranscriptionProvider();
    transcript = await provider.transcribe(
      file.buffer,
      file.mimetype,
      body.language || "fr",
      file.originalname,
    );

    if (provider instanceof GroqTranscriptionProvider) {
      transcriptionProvider = provider.lastProviderUsed || "groq";
    } else if (provider instanceof MockTranscriptionProvider) {
      transcriptionProvider = "mock";
    }
  }

  // 2. Application du pipeline de langage naturel au transcript obtenu
  const searchResult = await searchByNaturalLanguage({
    text: transcript,
    language: body.language || "fr",
    type: body.type,
    airportId: body.airportId,
    user,
  });

  return {
    success: true,
    transcript,
    ...(transcriptionProvider ? { transcriptionProvider } : {}),
    data: searchResult.data,
    interpretation: searchResult.interpretation,
    pagination: searchResult.pagination,
  };
};

export default {
  validateAudioMagicBytes,
  NoopTranscriptionProvider,
  MockTranscriptionProvider,
  GroqTranscriptionProvider,
  getTranscriptionProvider,
  processVoiceSearch,
};
