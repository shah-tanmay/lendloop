import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <main className="grid min-h-screen place-items-center px-5 py-10">
      <SignIn forceRedirectUrl="/browse" signUpUrl="/sign-up" />
    </main>
  );
}
