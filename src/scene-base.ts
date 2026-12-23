import { atlasAsset, imageAsset, queueAssetRequest, seAsset, spritesheetAsset } from "#app/asset-requests";
import { audioManager } from "#app/global-audio-manager";
import type { AssetRequest } from "#types/asset-set";
import { getCachedUrl } from "#utils/fetch-utils";
import Phaser from "phaser";

export const legacyCompatibleImages: string[] = [];

export class SceneBase extends Phaser.Scene {
  /**
   * Since everything is scaled up by 6 by default using the game.canvas is annoying
   * Until such point that we use the canvas normally, this will be easier than
   * having to divide every width and heigh by 6 to position and scale the ui
   * @readonly
   * @defaultValue
   * width: `320`
   * height: `180`
   */
  public readonly scaledCanvas = {
    width: 320, // (1920 / 6)
    height: 180, // (1080 / 6)
  } as const;

  public init(): void {
    this.load.on(Phaser.Loader.Events.FILE_LOAD, (file: Phaser.Loader.File) => {
      if (file.key.endsWith("_legacy")) {
        const fileKey = file.key.slice(0, -7);
        legacyCompatibleImages.push(fileKey);
      }
    });
  }

  public loadImage(key: string, folder: string, filename = `${key}.png`): this {
    return this.queueAssets(imageAsset(key, folder, filename));
  }

  public loadSpritesheet(key: string, folder: string, size: number, filename = `${key}.png`): this {
    return this.queueAssets(spritesheetAsset(key, folder, size, filename));
  }

  public loadAtlas(key: string, folder: string, filenameRoot = key): this {
    return this.queueAssets(atlasAsset(key, folder, filenameRoot));
  }

  public loadSe(key: string, folder = "se", filenames: string | string[] = `${key}.wav`): this {
    if (!audioManager.isAudioEnabled) {
      return this;
    }

    return this.queueAssets(seAsset(key, folder, filenames));
  }

  /**
   * Queue the given requests on this scene's loader, without tracking them.
   * Assets loaded this way are never unloaded; use the asset manager for anything that should be.
   * @param requests - The requests to queue
   */
  protected queueAssets(requests: readonly AssetRequest[]): this {
    for (const request of requests) {
      queueAssetRequest(this.load, request);
    }
    return this;
  }

  /**
   * Load a BGM file into the audio cache, fully decoded.
   * @param key - The name of the audio file as it appears in the `audio/bgm` directory (without the file extension)
   * @returns A promise that resolves once the BGM is in the audio cache
   * @throws If this device can't load the file, or it fails to load
   */
  public async loadBgm(key: string): Promise<void> {
    if (this.cache.audio.exists(key)) {
      return;
    }

    // Phaser silently skips queuing audio it can't play, which would leave the promise below pending forever
    if (this.sound instanceof Phaser.Sound.NoAudioSoundManager || !this.sys.game.device.audio.mp3) {
      throw new Error(`BGM can't be loaded on this device: ${key}`);
    }

    const { promise, resolve, reject } = Promise.withResolvers<void>();

    const completeEvent = `filecomplete-audio-${key}`;

    const onComplete = () => {
      this.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, onError);
      resolve();
    };

    const onError = (file: Phaser.Loader.File) => {
      if (file.key === key) {
        this.load.off(completeEvent, onComplete);
        this.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, onError);
        reject(new Error(`Failed to load BGM: ${key}`));
      }
    };

    this.load.once(completeEvent, onComplete);
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, onError);
    this.load.audio(key, getCachedUrl(`audio/bgm/${key}.mp3`));
    this.load.start();

    return await promise;
  }

  /**
   * Load a BGM file as compressed bytes for streaming.
   * This allows the game to either decode on demand, or
   * fallback to normal loading if streaming is not supported on the device.
   * @param key - The name of the audio file as it appears in the `audio/bgm` directory (without the file extension)
   * @param extension - (Default `"mp3"`) File extension to load
   * @returns A promise that resolves to the loaded ArrayBuffer of the BGM file
   */
  public async loadBgmBytes(key: string, extension = "mp3"): Promise<ArrayBuffer> {
    const cached: ArrayBuffer | undefined = this.cache.binary.get(key);
    if (cached != null) {
      return cached;
    }

    this.load.binary(key, getCachedUrl(`audio/bgm/${key}.${extension}`));
    const { promise, resolve, reject } = Promise.withResolvers<ArrayBuffer>();

    const completeEvent = `filecomplete-binary-${key}`;
    const onComplete = (_key: string, _type: string, data: ArrayBuffer) => {
      this.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, onError);
      resolve(data);
    };
    const onError = (file: Phaser.Loader.File) => {
      if (file.key === key) {
        this.load.off(completeEvent, onComplete);
        this.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, onError);
        reject(new Error(`Failed to load BGM bytes: ${key}`));
      }
    };
    this.load.once(completeEvent, onComplete);
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, onError);
    this.load.start();
    return await promise;
  }
}
