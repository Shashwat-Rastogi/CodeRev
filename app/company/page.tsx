import { getCompanyDirectory } from '@/lib/companyDirectory';
import CompanyDirectory from './CompanyDirectory';

export const dynamic = 'force-dynamic';

export default async function CompanyPage() {
  return <CompanyDirectory companies={await getCompanyDirectory()} />;
}
