import {
  Button,
  FormControl,
  FormText,
  IconButton,
  Input,
  Label,
  useBreakpoint,
  useToast,
} from '@edifice.io/react';
import { IconCopy } from '@edifice.io/react/icons';
import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

type CopyLinkFieldProps = {
  id: string;
  label: string;
  link: string;
  helperText?: ReactNode;
};

export const CopyLinkField = ({
  id,
  label,
  link,
  helperText,
}: CopyLinkFieldProps) => {
  const { t } = useTranslation('webconference');
  const toast = useToast();
  const { md } = useBreakpoint();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success(t('copy.link.success'));
    } catch {
      toast.error(t('copy.link.error'));
    }
  };

  return (
    <FormControl id={id}>
      <Label>{label}</Label>
      <div className="d-flex align-items-center gap-8">
        {/* FormControl isReadOnly would render the link as borderless plain text: readOnly goes to the
            field itself, spread because Input's types leave it out (it still reaches the <input>).
            overflow-hidden lets a long link shrink instead of pushing the button out of the row. */}
        <Input
          type="text"
          size="md"
          value={link}
          {...{ readOnly: true }}
          className="overflow-hidden"
          onFocus={(event) => event.target.select()}
        />
        {md ? (
          <Button
            type="button"
            variant="outline"
            leftIcon={<IconCopy />}
            className="flex-shrink-0"
            onClick={handleCopy}
          >
            {t('copy.link')}
          </Button>
        ) : (
          <IconButton
            type="button"
            variant="outline"
            icon={<IconCopy />}
            aria-label={t('copy.link')}
            onClick={handleCopy}
          />
        )}
      </div>
      {helperText && <FormText>{helperText}</FormText>}
    </FormControl>
  );
};
