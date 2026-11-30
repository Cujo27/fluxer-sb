// SPDX-License-Identifier: AGPL-3.0-or-later

export interface DeepFilterTuningRange {
	min: number;
	max: number;
	default: number;
}

export const DEEP_FILTER_SUPPRESSION_DB: DeepFilterTuningRange = {min: 6, max: 100, default: 50};
export const DEEP_FILTER_INPUT_GAIN_DB: DeepFilterTuningRange = {min: -20, max: 30, default: 0};
export const DEEP_FILTER_OUTPUT_GAIN_DB: DeepFilterTuningRange = {min: -40, max: 20, default: 0};
export const DEEP_FILTER_POST_FILTER_DEFAULT = true;
// Same strength the DeepFilterNet CLI uses for `--pf`.
const DEEP_FILTER_POST_FILTER_BETA = 0.02;

export interface DeepFilterTuning {
	attenLimDb: number;
	inputGain: number;
	outputGain: number;
	postFilterBeta: number;
}

export function clampDeepFilterTuningDb(range: DeepFilterTuningRange, value: unknown): number {
	if (typeof value !== 'number' || !Number.isFinite(value)) return range.default;
	return Math.max(range.min, Math.min(range.max, Math.round(value)));
}

export function isSameDeepFilterTuning(a: DeepFilterTuning, b: DeepFilterTuning): boolean {
	return (
		a.attenLimDb === b.attenLimDb &&
		a.inputGain === b.inputGain &&
		a.outputGain === b.outputGain &&
		a.postFilterBeta === b.postFilterBeta
	);
}

function dbToGain(db: number): number {
	return 10 ** (db / 20);
}

export function resolveDeepFilterTuning(
	suppressionDb: number,
	inputGainDb: number,
	outputGainDb: number,
	postFilter: boolean,
): DeepFilterTuning {
	return {
		attenLimDb: suppressionDb,
		inputGain: dbToGain(inputGainDb),
		outputGain: dbToGain(outputGainDb),
		postFilterBeta: postFilter ? DEEP_FILTER_POST_FILTER_BETA : 0,
	};
}
