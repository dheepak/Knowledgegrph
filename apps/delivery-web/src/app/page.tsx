import { redirect } from 'next/navigation';
import { DEFAULT_TENANT } from '@/lib/tenant';

/** Root redirects to the default tenant (§ repository structure). */
export default function RootPage() {
  redirect(`/${DEFAULT_TENANT}`);
}
