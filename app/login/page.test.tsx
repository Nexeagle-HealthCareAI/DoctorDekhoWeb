import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { I18nProvider } from "@/lib/i18n/I18nContext";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ usePathname: () => "/login", useRouter: () => ({ replace }) }));
vi.mock("@/components/patient/PatientTopBar", () => ({ default: () => null }));
vi.mock("@/components/patient/PhoneVerification", () => ({ default: () => null }));
vi.mock("@/hooks/usePatientAuth", () => ({ usePatientAuth: () => ({ isLoggedIn: true }) }));

import LoginPage from "./page";

describe("after logging in", () => {
  beforeEach(() => replace.mockClear());
  it.each([
    ["/login?next=/profile/family", "/profile/family"],
    ["/login", "/appointments"],
    ["/login?next=https://evil.example", "/appointments"],
    ["/login?next=//evil.example", "/appointments"],
    ["/login?next=/%5Cevil.example", "/appointments"],
  ])("%s goes to %s", async (url, to) => {
    window.history.replaceState(null, "", url);
    render(<I18nProvider><LoginPage /></I18nProvider>);
    await waitFor(() => expect(replace).toHaveBeenCalledWith(to));
  });
});
