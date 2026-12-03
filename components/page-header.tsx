import { Suspense } from "react";
import type { Role } from "@/lib/demo-data";
import { getCompanies, getLabs } from "@/lib/data";
import { getCompanyId, getLabId, getRole, isDemo } from "@/lib/role";
import { AccountMenu, type Account } from "@/components/account-menu";
import { RoleSwitcher } from "@/components/role-switcher";

type Heading = { title: string };

const initials = (name: string) =>
  name
    .replace(/^(Dr\.|Prof\.)\s+/, "")
    .split(" ")
    .map((w) => w[0])
    .join("");

// Who you're signed in as, and the other accounts on your side, from the database.
async function getAccounts(role: Role): Promise<{ current: Account | undefined; accounts: Account[] }> {
  const accounts: Account[] =
    role === "company"
      ? (await getCompanies()).map((c) => ({
          id: c.id,
          name: c.contact,
          subtitle: c.name,
          initials: initials(c.contact),
        }))
      : (await getLabs()).map((l) => ({ id: l.id, name: l.lead, subtitle: l.name, initials: initials(l.lead) }));
  const id = role === "company" ? await getCompanyId() : await getLabId();
  return { current: accounts.find((a) => a.id === id), accounts };
}

// The role and account come from cookies, so this part renders per request.
async function HeaderControls() {
  const role = await getRole();
  const { current, accounts } = await getAccounts(role);

  return (
    <div className="flex shrink-0 items-center gap-2 md:gap-4">
      <RoleSwitcher role={role} />
      {current && (
        <AccountMenu
          current={current}
          accounts={accounts}
          side={role === "company" ? "company" : "researcher"}
          demo={await isDemo()}
        />
      )}
    </div>
  );
}

function HeadingText({ title }: Heading) {
  return <h1 className="text-xl font-semibold text-zinc-900">{title}</h1>;
}

async function RoleHeading({ byRole }: { byRole: Record<Role, Heading> }) {
  return <HeadingText {...byRole[await getRole()]} />;
}

// Pass `title`, or `byRole` for a page whose heading depends on the role.
export function PageHeader(props: Heading | { byRole: Record<Role, Heading> }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-zinc-200 bg-white px-4 py-4 md:flex-nowrap md:px-8 md:py-5">
      {"byRole" in props ? (
        <Suspense fallback={<div className="h-7" />}>
          <RoleHeading byRole={props.byRole} />
        </Suspense>
      ) : (
        <HeadingText {...props} />
      )}

      <Suspense>
        <HeaderControls />
      </Suspense>
    </header>
  );
}
