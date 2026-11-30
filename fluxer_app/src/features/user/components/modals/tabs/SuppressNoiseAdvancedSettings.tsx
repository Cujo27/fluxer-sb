// SPDX-License-Identifier: AGPL-3.0-or-later

import {Button} from '@app/features/ui/button/Button';
import {Switch} from '@app/features/ui/components/form/FormSwitch';
import {RESET_SLIDER_TO_DEFAULT_VALUE_DESCRIPTOR, Slider} from '@app/features/ui/components/Slider';
import {canResetSliderValue, SliderResetIconButton} from '@app/features/ui/components/slider/SliderResetIconButton';
import FocusRing from '@app/features/ui/focus_ring/FocusRing';
import {Tooltip} from '@app/features/ui/tooltip/Tooltip';
import styles from '@app/features/user/components/modals/tabs/SuppressNoiseAdvancedSettings.module.css';
import voiceTabStyles from '@app/features/user/components/modals/tabs/UserVoiceTab.module.css';
import * as VoiceSettingsCommands from '@app/features/voice/commands/VoiceSettingsCommands';
import VoiceSettings from '@app/features/voice/state/VoiceSettings';
import {
	DEEP_FILTER_INPUT_GAIN_DB,
	DEEP_FILTER_OUTPUT_GAIN_DB,
	DEEP_FILTER_POST_FILTER_DEFAULT,
	DEEP_FILTER_SUPPRESSION_DB,
	type DeepFilterTuningRange,
} from '@app/features/voice/utils/noise_suppression/DeepFilterTuning';
import {getNoiseSuppressionBackendDescriptor} from '@app/features/voice/utils/noise_suppression/NoiseSuppressionBackends';
import {readRequestedNoiseSuppressionBackend} from '@app/features/voice/utils/noise_suppression/NoiseSuppressionRuntime';
import type {MessageDescriptor} from '@lingui/core';
import {msg} from '@lingui/core/macro';
import {useLingui} from '@lingui/react/macro';
import {CaretDownIcon} from '@phosphor-icons/react';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';
import {useId, useState} from 'react';

const ADVANCED_DESCRIPTOR = msg({
	message: 'Advanced',
	comment: 'Disclosure button in the voice settings that reveals advanced noise suppression tuning.',
});
const ADVANCED_INTRO_DESCRIPTOR = msg({
	message:
		'Most people never need to change these. If your voice sounds fine, leave them as they are. You can always reset them.',
	comment: 'Intro text inside the advanced noise suppression settings. Written for non-technical users.',
});
const SUPPRESSION_STRENGTH_DESCRIPTOR = msg({
	message: 'Suppression strength',
	comment: 'Slider label in the advanced noise suppression settings.',
});
const SUPPRESSION_STRENGTH_DESCRIPTION_DESCRIPTOR = msg({
	message:
		'How much background noise gets removed. Higher removes more noise, like keyboards, fans or traffic. If your voice sounds robotic, muffled or cuts out, try lowering it.',
	comment: 'Description for the suppression strength slider. Written for non-technical users.',
});
const INPUT_GAIN_DESCRIPTOR = msg({
	message: 'Input gain',
	comment: 'Slider label in the advanced noise suppression settings. Level fed into the noise filter.',
});
const INPUT_GAIN_DESCRIPTION_DESCRIPTOR = msg({
	message:
		'How loud your microphone is before noise is removed. Raise it if a quiet voice gets removed along with the noise. Lower it if a loud mic makes your voice sound distorted.',
	comment: 'Description for the input gain slider. Written for non-technical users.',
});
const OUTPUT_GAIN_DESCRIPTOR = msg({
	message: 'Output gain',
	comment: 'Slider label in the advanced noise suppression settings. Level coming out of the noise filter.',
});
const OUTPUT_GAIN_DESCRIPTION_DESCRIPTOR = msg({
	message:
		'How loud your voice is after noise is removed. Change this if others say you sound too quiet or too loud. Your normal input volume slider works too.',
	comment: 'Description for the output gain slider. Written for non-technical users.',
});
const POST_FILTER_DESCRIPTOR = msg({
	message: 'Extra cleanup',
	comment: 'Switch label in the advanced noise suppression settings. Turns on the DeepFilterNet post-filter.',
});
const POST_FILTER_DESCRIPTION_DESCRIPTOR = msg({
	message:
		'Removes the faint leftover noise that can remain after the main filter. Turn it off if your voice sounds thin or dull.',
	comment: 'Description for the post-filter switch. Written for non-technical users.',
});
const RESET_TO_DEFAULTS_DESCRIPTOR = msg({
	message: 'Reset to defaults',
	comment: 'Button that restores all advanced noise suppression settings to their defaults.',
});
const RESET_TO_DEFAULTS_TOOLTIP_DESCRIPTOR = msg({
	message: 'Restore the recommended settings.',
	comment: 'Tooltip for the reset-to-defaults button in the advanced noise suppression settings.',
});

type TuningKey = 'deepFilterSuppressionDb' | 'deepFilterInputGainDb' | 'deepFilterOutputGainDb';

interface TuningSliderConfig {
	key: TuningKey;
	range: DeepFilterTuningRange;
	label: MessageDescriptor;
	description: MessageDescriptor;
	signed: boolean;
	requiresStrength: boolean;
}

const TUNING_SLIDERS: ReadonlyArray<TuningSliderConfig> = [
	{
		key: 'deepFilterSuppressionDb',
		range: DEEP_FILTER_SUPPRESSION_DB,
		label: SUPPRESSION_STRENGTH_DESCRIPTOR,
		description: SUPPRESSION_STRENGTH_DESCRIPTION_DESCRIPTOR,
		signed: false,
		requiresStrength: true,
	},
	{
		key: 'deepFilterInputGainDb',
		range: DEEP_FILTER_INPUT_GAIN_DB,
		label: INPUT_GAIN_DESCRIPTOR,
		description: INPUT_GAIN_DESCRIPTION_DESCRIPTOR,
		signed: true,
		requiresStrength: false,
	},
	{
		key: 'deepFilterOutputGainDb',
		range: DEEP_FILTER_OUTPUT_GAIN_DB,
		label: OUTPUT_GAIN_DESCRIPTOR,
		description: OUTPUT_GAIN_DESCRIPTION_DESCRIPTOR,
		signed: true,
		requiresStrength: false,
	},
];

type TuningPatch = Partial<Record<TuningKey, number>> & {deepFilterPostFilter?: boolean};

function updateTuning(patch: TuningPatch): void {
	VoiceSettingsCommands.update(patch);
}

function formatDb(value: number, signed: boolean): string {
	return `${signed && value > 0 ? '+' : ''}${value} dB`;
}

export const SuppressNoiseAdvancedSettings = observer(function SuppressNoiseAdvancedSettings() {
	const {i18n} = useLingui();
	const [expanded, setExpanded] = useState(false);
	const contentId = `${useId()}-suppress-noise-advanced`;
	const descriptor = getNoiseSuppressionBackendDescriptor(readRequestedNoiseSuppressionBackend());
	if (descriptor.engine !== 'deep_filter') return null;
	const sliders = TUNING_SLIDERS.filter((slider) => !slider.requiresStrength || descriptor.usesSuppressionStrength);
	const isAtDefaults =
		VoiceSettings.deepFilterPostFilter === DEEP_FILTER_POST_FILTER_DEFAULT &&
		sliders.every((slider) => VoiceSettings[slider.key] === slider.range.default);
	const resetAll = () => {
		const patch: TuningPatch = {deepFilterPostFilter: DEEP_FILTER_POST_FILTER_DEFAULT};
		for (const slider of sliders) patch[slider.key] = slider.range.default;
		updateTuning(patch);
	};
	return (
		<div className={styles.root} data-flx="user.voice-tab.suppress-noise-advanced">
			<FocusRing offset={-2} data-flx="user.voice-tab.suppress-noise-advanced.focus-ring">
				<button
					type="button"
					className={styles.toggle}
					aria-expanded={expanded}
					aria-controls={contentId}
					onClick={() => setExpanded((current) => !current)}
					data-flx="user.voice-tab.suppress-noise-advanced.toggle"
				>
					<span>{i18n._(ADVANCED_DESCRIPTOR)}</span>
					<CaretDownIcon
						weight="bold"
						aria-hidden
						className={clsx(styles.caret, expanded && styles.caretExpanded)}
						data-flx="user.voice-tab.suppress-noise-advanced.caret"
					/>
				</button>
			</FocusRing>
			{expanded && (
				<div id={contentId} className={styles.content} data-flx="user.voice-tab.suppress-noise-advanced.content">
					<p className={voiceTabStyles.pttSettingDescription} data-flx="user.voice-tab.suppress-noise-advanced.intro">
						{i18n._(ADVANCED_INTRO_DESCRIPTOR)}
					</p>
					<Switch
						label={i18n._(POST_FILTER_DESCRIPTOR)}
						description={i18n._(POST_FILTER_DESCRIPTION_DESCRIPTOR)}
						value={VoiceSettings.deepFilterPostFilter}
						onChange={(value) => updateTuning({deepFilterPostFilter: value})}
						ariaLabel={i18n._(POST_FILTER_DESCRIPTOR)}
						data-flx="user.voice-tab.suppress-noise-advanced.switch.post-filter"
					/>
					{sliders.map((slider) => {
						const value = VoiceSettings[slider.key];
						const update = (next: number) => updateTuning({[slider.key]: next});
						return (
							<div
								key={slider.key}
								className={voiceTabStyles.sensitivitySliderWrapper}
								data-flx={`user.voice-tab.suppress-noise-advanced.${slider.key}`}
							>
								<div
									className={voiceTabStyles.sliderLabelRow}
									data-flx={`user.voice-tab.suppress-noise-advanced.${slider.key}.label-row`}
								>
									<div
										className={voiceTabStyles.sliderLabel}
										data-flx={`user.voice-tab.suppress-noise-advanced.${slider.key}.label`}
									>
										{i18n._(slider.label)}
									</div>
									<SliderResetIconButton
										canReset={canResetSliderValue(value, slider.range.default)}
										onReset={() => update(slider.range.default)}
										ariaLabel={i18n._(RESET_SLIDER_TO_DEFAULT_VALUE_DESCRIPTOR)}
										dataFlx={`user.voice-tab.suppress-noise-advanced.${slider.key}.reset`}
										data-flx={`user.voice-tab.suppress-noise-advanced.${slider.key}.reset-icon-button`}
									/>
								</div>
								<p
									className={clsx(voiceTabStyles.pttSettingDescription, styles.sliderDescription)}
									data-flx={`user.voice-tab.suppress-noise-advanced.${slider.key}.description`}
								>
									{i18n._(slider.description)}
								</p>
								<Slider
									value={value}
									defaultValue={value}
									factoryDefaultValue={slider.range.default}
									minValue={slider.range.min}
									maxValue={slider.range.max}
									step={1}
									onValueRender={(next) => formatDb(next, slider.signed)}
									asValueChanges={update}
									onValueChange={update}
									data-flx={`user.voice-tab.suppress-noise-advanced.${slider.key}.slider`}
								/>
							</div>
						);
					})}
					<div className={styles.footer} data-flx="user.voice-tab.suppress-noise-advanced.footer">
						<Tooltip
							text={i18n._(RESET_TO_DEFAULTS_TOOLTIP_DESCRIPTOR)}
							data-flx="user.voice-tab.suppress-noise-advanced.tooltip"
						>
							<Button
								variant="secondary"
								small={true}
								disabled={isAtDefaults}
								onClick={resetAll}
								data-flx="user.voice-tab.suppress-noise-advanced.button.reset-to-defaults"
							>
								{i18n._(RESET_TO_DEFAULTS_DESCRIPTOR)}
							</Button>
						</Tooltip>
					</div>
				</div>
			)}
		</div>
	);
});
