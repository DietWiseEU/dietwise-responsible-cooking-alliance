import { authService } from '@/auth/authService';

function onRuntimeMessage(msg: { type?: string; code: string }) {
	if (msg.type === 'AUTH_CALLBACK') {
		authService.handleCallback(msg.code).catch((e) => console.error('Login failed', e));
	}
}

if (typeof browser !== 'undefined' && typeof browser.sidebarAction !== 'undefined') {
	browser.action.onClicked.addListener(() => {
		browser.sidebarAction.open();
	});

	browser.runtime.onMessage.addListener(onRuntimeMessage);
} else if (typeof chrome !== 'undefined' && typeof chrome.sidePanel !== 'undefined') {
	chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((error) => console.error(error));

	chrome.runtime.onMessage.addListener(onRuntimeMessage);
}
