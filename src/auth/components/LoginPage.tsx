import { useAtomValue, useSetAtom } from 'jotai';
import { useTranslation } from 'react-i18next';
import { TbExclamationCircle } from 'react-icons/tb';
import { loginAtom, loginFailedAtom } from '@/auth/atoms';
import HelpComponent from '@/help/components/HelpComponent';

const LoginPage: React.FC = () => {
	const login = useSetAtom(loginAtom);
	const loginFailed = useAtomValue(loginFailedAtom);
	const { t } = useTranslation();

	return (
		<div className="flex h-full flex-col gap-[15px] p-[8px]">
			<button className="btn btn-accent" onClick={login}>
				{t('login.loginLabel')}
			</button>
			{loginFailed ? (
				<div role="alert" className="alert alert-error">
					<TbExclamationCircle />
					<span>{t('login.loginFailed')}</span>
				</div>
			) : null}
			<HelpComponent target="LOGIN" />
		</div>
	);
};

export default LoginPage;
