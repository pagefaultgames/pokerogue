import { globalScene } from "#app/global-scene";
import type { SceneBase } from "#app/scene-base";
import type Phaser from "phaser";
import type { Except } from "type-fest";

/**
 * Argument type for {@linkcode playTween},
 * containing all attributes of {@linkcode Phaser.Types.Tweens.TweenBuilderConfig | TweenBuilderConfig}
 * save for ones related to the `onComplete` callback.
 * @internal
 */
type PlayTweenConfig = Except<
  Phaser.Types.Tweens.TweenBuilderConfig | Phaser.Types.Tweens.TweenChainBuilderConfig,
  "onComplete" | "onCompleteParams",
  { requireExactProps: true }
>;

/**
 * Play a Tween animation and wait for its animation to complete.
 * @param config - The config for a single Tween
 * @param scene - (Default {@linkcode globalScene}) The {@linkcode SceneBase} on which the Tween should play
 * @returns A Promise that resolves once the Tween has been played.
 * @remarks
 * This is the preferred way to use Phaser's Tween system when simultaneous animations are not needed.
 */
export async function playTween(config: PlayTweenConfig, scene: SceneBase = globalScene): Promise<void> {
  await new Promise(resolve =>
    scene.tweens.add({
      ...config,
      onComplete: resolve,
    }),
  );
}

/**
 * Argument type for {@linkcode playNumberTween},
 * containing all attributes of {@linkcode Phaser.Types.Tweens.NumberTweenBuilderConfig | NumberTweenBuilderConfig}
 * save for ones related to the `onComplete` callback.
 * @internal
 */
interface PlayNumberTweenConfig
  extends Except<
    Phaser.Types.Tweens.NumberTweenBuilderConfig,
    "onComplete" | "onCompleteParams",
    { requireExactProps: true }
  > {}

/**
 * Play a NumberTween and wait for it to complete.
 * @param config - The config for a single NumberTween
 * @param scene - (Default {@linkcode globalScene}) The {@linkcode SceneBase} on which the NumberTween should play
 * @returns A Promise that resolves once the NumberTween has finished playing.
 */
export async function playNumberTween(config: PlayNumberTweenConfig, scene: SceneBase = globalScene): Promise<void> {
  await new Promise(resolve =>
    scene.tweens.addCounter({
      ...config,
      onComplete: resolve,
    }),
  );
}

/**
 * Mirrors the animation frames of a source sprite onto a copy sprite by adding an `animationupdate` listener to the source sprite.
 *
 * @param source - The source sprite whose animation frames will be mirrored.
 * @param copy - The copy sprite that will mirror the animation frames of the source.
 *
 * @remarks
 * The listener will automatically be removed when the copy sprite is destroyed.
 */
export function mirrorAnimationFrames(source: Phaser.GameObjects.Sprite, copy: Phaser.GameObjects.Sprite): void {
  const onUpdate = (_anim: Phaser.Animations.Animation, frame: Phaser.Animations.AnimationFrame): void => {
    if (frame.textureKey === copy.texture.key) {
      copy.setFrame(frame.textureFrame);
    }
  };
  const stop = (): void => {
    source.off("animationupdate", onUpdate);
    copy.off("destroy", stop);
  };
  source.on("animationupdate", onUpdate);
  copy.once("destroy", stop);
}
