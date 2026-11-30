// SPDX-License-Identifier: AGPL-3.0-or-later

import {showDmActionErrorModal} from '@app/features/app/components/alerts/DmActionErrorModal';
import {Limits} from '@app/features/app/utils/UserLimits';
import * as PrivateChannelCommands from '@app/features/channel/commands/PrivateChannelCommands';
import {MESSAGE_USER_DESCRIPTOR} from '@app/features/channel/components/channel_textarea/shared';
import * as MessageCommands from '@app/features/messaging/commands/MessageCommands';
import * as NavigationCommands from '@app/features/navigation/commands/NavigationCommands';
import {Logger} from '@app/features/platform/utils/AppLogger';
import {Input} from '@app/features/ui/components/form/FormInput';
import {ME} from '@fluxer/constants/src/AppConstants';
import {fromTimestamp} from '@fluxer/snowflake/src/SnowflakeUtils';
import {useLingui} from '@lingui/react/macro';
import type React from 'react';
import {useEffect, useRef, useState} from 'react';

const logger = new Logger('UserProfilePopoutMessageInput');

interface UserProfilePopoutMessageInputProps {
	userId: string;
	displayName: string;
	onSent: () => void;
}

export function UserProfilePopoutMessageInput({userId, displayName, onSent}: UserProfilePopoutMessageInputProps) {
	const {i18n} = useLingui();
	const [content, setContent] = useState('');
	const [sending, setSending] = useState(false);
	const inputRef = useRef<HTMLInputElement>(null);
	// Focus as soon as the popout opens so typing goes straight into the message.
	useEffect(() => {
		inputRef.current?.focus({preventScroll: true});
	}, []);
	const submit = async () => {
		const trimmed = content.trim();
		if (!trimmed || sending) return;
		setSending(true);
		try {
			const channelId = await PrivateChannelCommands.ensureDMChannel(userId);
			const result = await MessageCommands.send(channelId, {content: trimmed, nonce: fromTimestamp(Date.now())});
			if (!result) return;
			setContent('');
			onSent();
			NavigationCommands.selectChannel(ME, channelId);
		} catch (error) {
			logger.error('Failed to send DM from profile popout:', error);
			showDmActionErrorModal(error);
		} finally {
			setSending(false);
		}
	};
	const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
		if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
		event.preventDefault();
		void submit();
	};
	return (
		<Input
			ref={inputRef}
			value={content}
			onChange={(event) => setContent(event.target.value)}
			onKeyDown={handleKeyDown}
			placeholder={i18n._(MESSAGE_USER_DESCRIPTOR, {userName: displayName})}
			aria-label={i18n._(MESSAGE_USER_DESCRIPTOR, {userName: displayName})}
			maxLength={Limits.getMaxMessageLength()}
			disabled={sending}
			data-flx="user.user-profile-popout-message-input.input"
		/>
	);
}
