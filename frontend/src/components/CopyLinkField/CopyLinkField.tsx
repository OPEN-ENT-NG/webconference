import {
  Alert,
  ButtonBeta,
  FormControl,
  Input,
  Label,
} from '@edifice.io/react';
import { IconCopy } from '@edifice.io/react/icons';
import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useActionToast } from '~/hooks/useActionToast';
import styles from './CopyLinkField.module.css';

type CopyLinkFieldProps = {
  id: string;
  label: string;
  link: string;
  notice?: ReactNode;
};

export const CopyLinkField = ({
  id,
  label,
  link,
  notice,
}: CopyLinkFieldProps) => {
  const { t } = useTranslation('webconference');
  const toast = useActionToast('copy-link');
  const noticeId = `${id}-notice`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success(t('copy.link.success'));
    } catch {
      toast.error(t('copy.link.error'));
    }
  };

  return (
    <FormControl id={id} data-testid="copy-link-field">
      <Label className={styles.label}>{label}</Label>
      {/* Alert takes no id: the wrapper carries the one the field's description points to. */}
      {notice && (
        <div
          id={noticeId}
          data-testid="copy-link-field-notice"
          className={styles.notice}
        >
          <Alert type="info">{notice}</Alert>
        </div>
      )}
      <div className={styles.row}>
        {/* FormControl isReadOnly would render the link as borderless plain text: readOnly goes to the
            field itself, spread because Input's types leave it out (it still reaches the <input>). */}
        <Input
          data-testid="copy-link-field-input"
          type="text"
          size="lg"
          value={link}
          {...{ readOnly: true }}
          aria-describedby={notice ? noticeId : undefined}
          className={styles.input}
          onFocus={(event) => event.target.select()}
        />
        {/* Every link has its copy button: the name tells them apart, starting with the visible text. */}
        <ButtonBeta
          data-testid="copy-link-field-copy"
          type="button"
          variant="ghost"
          color="tertiary"
          leftIcon={<IconCopy />}
          aria-label={t('copy.link.named', { label })}
          className={styles.copy}
          onClick={handleCopy}
        >
          {t('copy.link')}
        </ButtonBeta>
      </div>
    </FormControl>
  );
};
