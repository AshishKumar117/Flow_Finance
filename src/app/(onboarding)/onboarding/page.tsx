import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";

export const metadata = {
  title: "Set up your account",
};

export default function OnboardingPage() {
  return (
    <div>
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          Let&apos;s set you up
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Three quick steps and you&apos;re ready to track your money.
        </p>
      </div>
      <OnboardingWizard />
    </div>
  );
}
