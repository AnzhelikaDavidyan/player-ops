import { useState } from "react";
import styles from './CopyButton.module.scss'

export function CopyButton({ textToCopy }: { textToCopy: string }) {
    const [copied, setCopied] = useState(false);

    async function handleCopy() {
        try {
            await navigator.clipboard.writeText(textToCopy);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000); // Reset after 2 seconds
        } catch (err) {
            console.error('Failed to copy text: ', err);
        }
    }

    return (
        <button type="button" className={styles.copyButton} onClick={handleCopy}>
            {copied ? 'Copied!' : 'Copy ID'}
        </button>
    );
}
