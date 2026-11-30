// SPDX-License-Identifier: AGPL-3.0-or-later

import {
	clampDeepFilterTuningDb,
	DEEP_FILTER_INPUT_GAIN_DB,
	DEEP_FILTER_SUPPRESSION_DB,
	resolveDeepFilterTuning,
} from '@app/features/voice/utils/noise_suppression/DeepFilterTuning';
import availability from '@app/features/voice/utils/noise_suppression/NoiseSuppressionAvailability';
import {selectUsableNoiseSuppressionBackend} from '@app/features/voice/utils/noise_suppression/NoiseSuppressionBackends';
import {beforeEach, describe, expect, it} from 'vitest';

describe('noise suppression fallback chain', () => {
	beforeEach(() => {
		availability.failures.clear();
		availability.setDeepFilterAssetState('ready');
		availability.setInputContextRate(48000);
		availability.setVoiceInputGraphUnavailable(false);
	});

	it('keeps DeepFilterNet when it is usable', () => {
		expect(availability.resolveEffectiveBackend('deep_filter')).toBe('deep_filter');
	});

	it('falls back to RNNoise while DeepFilterNet assets load', () => {
		availability.setDeepFilterAssetState('loading');
		expect(availability.resolveEffectiveBackend('deep_filter')).toBe('rnnoise');
	});

	it('falls back to RNNoise when DeepFilterNet failed', () => {
		availability.markBackendFailed('deep_filter', 'runtime', 0);
		expect(availability.resolveEffectiveBackend('deep_filter')).toBe('rnnoise');
	});

	it('falls back to standard when RNNoise failed too', () => {
		availability.markBackendFailed('deep_filter', 'runtime', 0);
		availability.markBackendFailed('rnnoise', 'runtime', 0);
		expect(availability.resolveEffectiveBackend('deep_filter')).toBe('standard');
	});

	it('falls back to standard for other backends', () => {
		availability.markBackendFailed('rnnoise', 'runtime', 0);
		expect(availability.resolveEffectiveBackend('rnnoise')).toBe('standard');
	});

	it('picks RNNoise when the runtime cannot run DeepFilterNet', () => {
		expect(
			selectUsableNoiseSuppressionBackend('deep_filter', {sampleRate: 48000, wasmSimd: false, audioWorklet: true}),
		).toBe('rnnoise');
	});
});

describe('DeepFilterNet tuning', () => {
	it('clamps and rounds dB values', () => {
		expect(clampDeepFilterTuningDb(DEEP_FILTER_SUPPRESSION_DB, 500)).toBe(100);
		expect(clampDeepFilterTuningDb(DEEP_FILTER_SUPPRESSION_DB, 0)).toBe(6);
		expect(clampDeepFilterTuningDb(DEEP_FILTER_INPUT_GAIN_DB, 12.4)).toBe(12);
		expect(clampDeepFilterTuningDb(DEEP_FILTER_INPUT_GAIN_DB, Number.NaN)).toBe(0);
	});

	it('keeps the previous hard-coded gains as defaults', () => {
		const tuning = resolveDeepFilterTuning(100, 20, -20, true);
		expect(tuning.attenLimDb).toBe(100);
		expect(tuning.inputGain).toBeCloseTo(10);
		expect(tuning.outputGain).toBeCloseTo(0.1);
		expect(tuning.postFilterBeta).toBeGreaterThan(0);
	});

	it('turns the post-filter off with a beta of 0', () => {
		expect(resolveDeepFilterTuning(50, 20, -20, false).postFilterBeta).toBe(0);
	});
});
