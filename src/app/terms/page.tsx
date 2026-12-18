import Link from "next/link";
import { PaginaLegal } from "@/components/product/landing/site";
import { metaPublica } from "@/lib/seo";

export const metadata = metaPublica("en", "termos", {
  title: "Terms of Use · SmartDayZ",
  description:
    "The rules for using SmartDayZ: account, free trial, subscription, cancellation and responsibilities.",
});

const CONTATO = "lab2appz.contato@gmail.com";

export default function TermsPage() {
  return (
    <PaginaLegal titulo="Terms of Use" atualizado="December 18, 2026">
      <section>
        <p>
          These terms explain how to use SmartDayZ, the smart priority scheduler
          from Lab2AppZ (who we are is in section 9). By creating an account or using the app, you
          agree to what is written here. If something doesn&apos;t make sense to
          you, just stop using the app and talk to us.
        </p>
      </section>

      <section>
        <h2>1. What SmartDayZ is</h2>
        <p>
          SmartDayZ helps you organize tasks, see urgency and importance with the
          Eisenhower matrix, and build your day from your energy peak. AI
          suggestions are only suggestions: nothing changes in your schedule
          without your confirmation, and the final decision is always yours.
        </p>
      </section>

      <section>
        <h2>2. Your account</h2>
        <ul>
          <li>
            You must provide a valid email and keep your access details secure.
          </li>
          <li>
            The account is personal. You are responsible for what is done with
            it.
          </li>
          <li>
            If you notice any use you do not recognize, tell us at {CONTATO}.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Free trial, subscription and payment</h2>
        <ul>
          <li>
            Pro starts with a free trial. The number of days is shown on the{" "}
            <Link href="/pricing">plans page</Link> and on the payment page. To
            start it, you add a card on Stripe&apos;s payment page. Nothing is
            charged during the trial. Each person can use the free trial once.
          </li>
          <li>
            When the trial ends, your card is charged the monthly price shown on
            the payment page, and the subscription renews automatically every
            month until you cancel. We email you before the first charge.
          </li>
          <li>
            You can cancel anytime from your account in the planner. If you
            cancel during the trial, you are not charged and Pro stays on until
            the trial ends. If you cancel later, Pro stays on until the end of
            the period you already paid for.
          </li>
          <li>
            Payments are processed by Stripe. Card details are entered only on
            Stripe&apos;s page; SmartDayZ never receives or stores your card
            number. You can update your card from your account.
          </li>
          <li>
            Prices and conditions may change. Any change applies only to the next
            charge and is announced in advance.
          </li>
        </ul>
      </section>

      <section>
        <h2>4. Cancellation</h2>
        <p>
          You can cancel at any time. Access continues until the end of the period
          you have already paid for, and the subscription is not renewed. To ask
          for help with cancellation or a refund, write to {CONTATO}. Withdrawal
          requests made within 7 days of the first charge are handled under the
          Brazilian Consumer Protection Code.
        </p>
      </section>

      <section>
        <h2>5. Acceptable use</h2>
        <p>When using SmartDayZ, you agree not to:</p>
        <ul>
          <li>try to access other people&apos;s accounts or data;</li>
          <li>
            overload, copy or probe the service by automated means without
            authorization;
          </li>
          <li>use the app for any illegal activity.</li>
        </ul>
        <p>If these rules are broken, the account may be suspended.</p>
      </section>

      <section>
        <h2>6. Your content</h2>
        <p>
          Tasks, schedules and notes you enter remain yours. We use this content
          only to make the app work for you, as explained in the{" "}
          <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </section>

      <section>
        <h2>7. Availability and responsibility</h2>
        <p>
          We work to keep SmartDayZ online and your data secure, but the service
          may have pauses for maintenance or failures outside our control. The app
          is an organization tool: the choices about your day and their results
          are yours.
        </p>
      </section>

      <section>
        <h2>8. Changes to these terms</h2>
        <p>
          When these terms change, the date at the top of this page is updated.
          Important changes are announced in the app or by email before they take
          effect.
        </p>
      </section>

      <section>
        <h2>9. Who we are, governing law and contact</h2>
        <p>
          SmartDayZ is a Lab2AppZ product operated by WANESSA MOURA RIBEIRO, Brazilian sole proprietor (MEI), CNPJ 62.561.177/0001-14, Lins, São Paulo, Brazil.
        </p>
        <p>
          These terms are governed by the laws of Brazil. Any dispute goes to
          the courts of Lins, São Paulo, Brazil, without prejudice to any right
          consumer protection law gives you to bring a claim where you live.
        </p>
        <p>
          Questions about these terms: 
          <a href={`mailto:${CONTATO}`}>{CONTATO}</a>.
        </p>
      </section>
    </PaginaLegal>
  );
}
