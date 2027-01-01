import React from 'react';
import Link from 'next/link';

/** Editorials imported from doocs/leetcode start with this heading; the few written for AlgoLamp do not. */
const isImported = (editorial: string) => editorial.startsWith('### Solution');

/** Credit that CC BY-SA 4.0 asks for. Without an editorial, the text is assumed to be imported. */
export function EditorialCredit({ editorial }: { editorial?: string | null }) {
  if (editorial === null || (editorial !== undefined && !isImported(editorial))) return null;
  const link = 'underline underline-offset-2 hover:text-amber-300';
  return (
    <p className="mt-4 border-t border-slate-800 pt-3 text-xs text-slate-400">
      Adapted from{' '}
      <a href="https://github.com/doocs/leetcode" target="_blank" rel="noreferrer" className={link}>doocs/leetcode</a>
      {' '}under{' '}
      <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className={link}>CC BY-SA 4.0</a>
      , shortened, reformatted and partly rewritten.{' '}
      <Link href="/credits" className={link}>Credits</Link>
    </p>
  );
}
