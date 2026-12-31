import Link from "next/link";
import { PaginaLegal } from "@/components/product/landing/site";
import { ofereceOPro } from "@/lib/billing/oferta";
import { metaPublica } from "@/lib/seo";

// Lê o interruptor da oferta do Pro com o site no ar (o build não recebe BILLING_PROVIDER).
export const dynamic = "force-dynamic";

export const metadata = metaPublica("en", "privacidade", {
  title: "Privacy Policy · SmartDayZ",
  description:
    "What data SmartDayZ stores, why, for how long, who it shares it with, and how to exercise your rights under the LGPD.",
});

const CONTATO = "lab2appz.contato@gmail.com";

export default function PrivacyPage() {
  const oferta = ofereceOPro("en");
  return (
    <PaginaLegal titulo="Privacy Policy" atualizado="December 31, 2026">
      <section>
        <p>
          This policy explains how SmartDayZ, a Lab2AppZ product, handles your
          personal data, in line with Brazil&apos;s General Data Protection Law
          (Law 13,709/2018, the LGPD). The data controller, responsible for that
          data, is WANESSA MOURA RIBEIRO, Brazilian sole proprietor (MEI), CNPJ 62.561.177/0001-14, Lins, São Paulo, Brazil, who runs Lab2AppZ. Contact us at{" "}
          <a href={`mailto:${CONTATO}`}>{CONTATO}</a>.
        </p>
        <p>
          As a small-scale data processing agent, the controller is not required
          to appoint a data protection officer (ANPD Resolution CD/ANPD No.
          2/2022). To talk about your data, use the same email: {CONTATO}.
        </p>
      </section>

      <section>
        <h2>1. What data we keep</h2>
        <ul>
          <li>
            <strong>Account:</strong> name, email, a password protected by
            encryption, and session records (access date, IP address and
            browser).
          </li>
          <li>
            <strong>App use:</strong> tasks, schedules, energy peak, answers to
            the initial questionnaire and the preferences you save, plus simple
            usage events (for example, that a screen was opened). The sleep
            times you enter in the questionnaire stay on your device only: the
            planner keeps the result (your peak and the hours your day starts
            and ends).
          </li>
          <li>
            <strong>Reminders, if you turn them on:</strong> the notification
            address your browser creates for this device and the times of the
            next 30 days. What you wrote stays on the device. If your account
            syncs across devices, the title goes along too, so a device can
            remind you of something you planned on another one. Each time is
            deleted once the reminder goes out, and turning reminders off
            deletes the rest.
          </li>
          <li>
            <strong>Copy of your planner:</strong> the file or text you save
            from the app is made on your device and does not go through our
            server. It stays wherever you put it. When you bring a copy back,
            the planner that was on the device is kept there for 7 days, so
            you can undo it. If your account syncs across devices, the planner
            you bring also goes to your account.
          </li>
          {oferta ? (
          <li>
            <strong>Payment, when applicable:</strong> subscription status, plan
            and billing dates, reported by the third-party payment provider
            named on this page before any charge. Card details are entered only
            on the provider&apos;s page and never reach SmartDayZ.
          </li>
) : null}
        </ul>
      </section>

      <section>
        <h2>2. How we use it</h2>
        <ul>
          <li>
            Creating and maintaining your account and, when it is on for your
            account, keeping your schedule in sync across devices (performance of
            the contract).
          </li>
          {oferta ? (
          <li>
            Enabling the free trial and the subscription and handling billing
            (performance of the contract).
          </li>
) : null}
          <li>
            Generating the AI suggestions you request, based on the day&apos;s
            tasks (performance of the contract).
          </li>
          <li>
            Understanding app usage to fix errors and improve the product
            (legitimate interest).
          </li>
          <li>
            Knowing which ads and channels bring people to SmartDayZ (legitimate
            interest).
          </li>
          <li>
            Answering your support requests and meeting legal obligations, such
            as keeping tax records.
          </li>
        </ul>
        <p>
          We do not sell your data, and we do not use the content of your tasks
          for advertising.
        </p>
      </section>

      <section>
        <h2>3. How long we keep it</h2>
        <ul>
          <li>
            Account and schedule data: for as long as the account exists. When
            you delete your account, it is removed within 30 days.
          </li>
          <li>
            Access records: 6 months, as required by Brazil&apos;s Marco Civil da
            Internet (internet civil framework).
          </li>
          {oferta ? (
          <li>
            Payment records: for the period required by Brazilian tax law,
            generally 5 years.
          </li>
) : null}
          <li>Backup copies are overwritten in the normal backup cycle.</li>
        </ul>
      </section>

      <section>
        <h2>4. Who we share it with</h2>
        <p>
          Only with the services SmartDayZ needs to work and with the services
          that measure our advertising:
        </p>
        <ul>
          <li>
            <strong>Hosting:</strong> the servers and database where the app and
            your schedule are stored.
          </li>
          <li>
            <strong>Email:</strong> the service that sends access messages,
            account notices and support replies.
          </li>
          <li>
            <strong>Reminders:</strong> your browser&apos;s notification service
            (Google, Apple, Mozilla or Microsoft) delivers them. The content is
            encrypted, and only your device can read it.
          </li>
          {oferta ? (
          <li>
            <strong>Payment:</strong> the third-party payment provider named on
            this page before any charge, which processes your subscription when
            you subscribe.
          </li>
) : null}
          <li>
            <strong>AI:</strong> when you request a suggestion, the text of the
            tasks involved is sent to the AI provider (Anthropic, maker of Claude) only to
            generate the response.
          </li>
          <li>
            <strong>Advertising measurement:</strong> Meta (Facebook and
            Instagram) and Google receive that a visit to a public page happened,
            {oferta
              ? "a sign-up, or a click to subscribe. When you subscribe, our server tells Meta about the purchase, with the amount and your email in hashed form (a code that cannot be converted back into your email)."
              : "or a sign-up."}{" "}
            They never receive your tasks or your schedule.
          </li>
        </ul>
        <p>
          We may also share data when a public authority requires it by law.
          Some of these services may store data outside Brazil, always with the
          safeguards provided for by the LGPD.
        </p>
      </section>

      <section>
        <h2>5. Your rights</h2>
        <p>Under the LGPD, you can request at any time:</p>
        <ul>
          <li>confirmation that we process your data and access to it;</li>
          <li>correction of incomplete or outdated data;</li>
          <li>
            export of your data in an open format (portability). You can export
            your planner yourself, with the Copy and export button in the app,
            with or without an account;
          </li>
          <li>
            deletion of your account and data, except what the law requires us
            to keep;
          </li>
          <li>
            information about who we share it with, and withdrawal of consent
            when consent is the legal basis.
          </li>
        </ul>
      </section>

      <section>
        <h2>6. How to ask</h2>
        <p>
          Write to <a href={`mailto:${CONTATO}`}>{CONTATO}</a> from your account
          email, saying what you need. We reply within 15 days. If you are not
          satisfied with the answer, you can also contact Brazil&apos;s National
          Data Protection Authority (ANPD). People in any country can exercise
          the rights listed above through the same contact.
        </p>
      </section>

      <section>
        <h2>7. Security and cookies</h2>
        <p>
          Access to the app uses an encrypted connection (HTTPS), and passwords
          are stored with encryption. The app installed on your phone keeps a
          copy of your schedule on the device so it can work without internet.
        </p>
        <p>
          Besides the cookies needed to keep you signed in, the public pages
          (overview, pricing, terms, this policy, the initial questionnaire and
          login) and sign-up use measurement cookies from Meta and Google. They
          help us see which ads and channels bring people who actually use
          SmartDayZ, and they are not used to build a consumer profile of you.
          Inside the app, the screens you open are not sent: Meta and Google only
          learn that an account was created{oferta ? " or that someone clicked to subscribe" : ""}.
          You can block this measurement in your browser or with an ad blocker,
          without losing anything in the app.
        </p>
        <p>
          We run our own counter, which is not Meta or Google, that records which
          public pages and sign-up steps a visit went through, how long it stayed
          on each one, and whether an error appeared on screen. It uses a random
          number stored in a cookie, does not keep your IP address, and does not
          read what you type: from forms, it only records the field name (for
          example, &quot;email&quot;). It helps us find where a page confuses
          people and who gives up, and it stays in Lab2AppZ&apos;s internal
          dashboard. Inside the app, it also does not receive the screens you
          open{oferta ? ": besides sign-up and the click to subscribe, it only counts taps on Save it for me, in the copy of your planner" : ""}.
        </p>
        <p>
          One cookie from us stores, for 90 days, only where your first visit came
          from (for example, an Instagram link or a Google search). When you
          create an account, that information and your optional answer about how
          you found SmartDayZ are recorded with the sign-up, so we can see which
          paths bring people. It is not sent to Meta or Google.
        </p>
      </section>

      <section>
        <h2>8. Changes to this policy</h2>
        <p>
          When this policy changes, the date at the top is updated, and important
          changes are announced in the app or by email. Using SmartDayZ is also
          subject to the <Link href="/terms">Terms of Use</Link>.
        </p>
      </section>
    </PaginaLegal>
  );
}
