import type { MockGameObject } from "#test/mocks/mock-game-object";
import type { MockTextureManager } from "#test/mocks/mock-texture-manager";

/**
 * Stub for Phaser.Textures.Texture object
 * Just mocks the function calls and data required for use in tests
 */
export class MockTexture implements MockGameObject {
  public manager: MockTextureManager;
  public key: string;
  public source;
  public frames: object;
  public firstFrame: string;
  public name: string;
  public active: boolean;

  constructor(manager, key: string, source) {
    this.manager = manager;
    this.key = key;
    this.source = source;

    const mockFrame = {
      width: 100,
      height: 100,
      cutX: 0,
      cutY: 0,
    };
    this.frames = {
      firstFrame: mockFrame,
      0: mockFrame,
      1: mockFrame,
      2: mockFrame,
      3: mockFrame,
      4: mockFrame,
    };
    this.firstFrame = "firstFrame";
  }

  /** Mocks getting a frame from the texture, defaulting to the first frame. */
  get(name?: string | number) {
    return this.frames[name ?? this.firstFrame] ?? this.frames[this.firstFrame];
  }

  /** Mocks the function call that gets an HTMLImageElement, see {@link Pokemon.updateFusionPalette} */
  getSourceImage() {
    return null;
  }

  setActive(active: boolean): this {
    this.active = active;
    return this;
  }

  setName(name: string): this {
    this.name = name;
    return this;
  }
}
