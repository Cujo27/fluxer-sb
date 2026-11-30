// SPDX-License-Identifier: AGPL-3.0-or-later

import {Logger} from '@app/features/platform/utils/AppLogger';
import {loadLazyModule} from '@app/features/platform/utils/LazyModuleLoader';
import VoiceRuntime from '@app/features/voice/engine/VoiceRuntime';
import type {SoundboardEffect} from '@app/features/voice/state/SoundboardEffects';
import SoundboardLibrary, {type SoundboardSound} from '@app/features/voice/state/SoundboardLibrary';

const logger = new Logger('SoundboardEvents');

export function handleSoundboardSoundUpsert(data: SoundboardSound): void {
	SoundboardLibrary.upsert(data);
}
export function handleSoundboardSoundDelete(data: {guild_id: string; sound_id: string}): void {
	SoundboardLibrary.remove(data.guild_id, data.sound_id);
}
export function handleVoiceChannelEffect(data: SoundboardEffect & {url?: string; sound_volume?: number}): void {
	const {url, sound_volume: soundVolume} = data;
	if (
		!url ||
		typeof soundVolume !== 'number' ||
		!VoiceRuntime.connected ||
		VoiceRuntime.channelId !== data.channel_id
	)
		return;
	// The voice engine depends on the gateway. Load it when an effect arrives, after event registration.
	void loadLazyModule(() => import('@app/features/voice/engine/SoundboardPlaybackEngine'))
		.then(({SoundboardPlaybackEngine}) => SoundboardPlaybackEngine.play({...data, url, sound_volume: soundVolume}))
		.catch((error) => logger.warn('Could not play soundboard effect', {error}));
}
