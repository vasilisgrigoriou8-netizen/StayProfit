# StayProfit

## Ιδιωτική εφαρμογή — τοπική δοκιμή Windows

Από PowerShell στον φάκελο του project, τρέξε πρώτα `npm.cmd test`, `npm.cmd run typecheck` και `npm.cmd run build`. Δεν χρειάζονται κλειδιά για αυτές τις δοκιμές.

Για το πλήρες Supabase χρειάζεται λειτουργικός Docker Engine. Το ότι ανοίγει το Docker Desktop δεν αρκεί: το `docker info --format '{{.ServerVersion}}'` πρέπει να επιστρέψει έκδοση server.

~~~powershell
cd C:\stayprofit
npx.cmd supabase start
npx.cmd supabase migration up --local
npm.cmd run local:env
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
~~~

Άφησε το Vite ανοιχτό. Το script τοπικής διαμόρφωσης γράφει μόνο δημόσια στοιχεία και δεν αντικαθιστά υπάρχουσα ρύθμιση. Επισκέψου http://127.0.0.1:5173/register και βρες το μήνυμα στο http://127.0.0.1:54324. Άνοιξε τον σύνδεσμο στον ίδιο browser. Το /app χρησιμοποιεί Supabase, ενώ το /demo παραμένει χωριστό. Για ανάκτηση πήγαινε στο /forgot-password.

## Πραγματικά email σε production

Η τοπική ρύθμιση Supabase στέλνει τα email στο Mailpit (`http://127.0.0.1:54324`) και ποτέ στο προσωπικό inbox. Για πραγματική αποστολή:

Για προσωρινό frontend preview, το project είναι έτοιμο για Vercel και το [vercel.json](./vercel.json) δρομολογεί τις client-side σελίδες (`/register`, `/login`, `/app`, recovery) στην εφαρμογή. Η δημοσίευση απαιτεί σύνδεση του project σε λογαριασμό/αποθετήριο Vercel· δεν έχει γίνει deploy από αυτό το workspace.

1. Στο production project του Supabase, ρύθμισε **Authentication → SMTP Settings** με SMTP provider, επιβεβαιωμένο sender και τα στοιχεία SPF/DKIM του domain. Μην βάλεις SMTP κωδικούς ή service-role key στο frontend ή σε μεταβλητές `VITE_`.
2. Στο **Authentication → URL Configuration**, όρισε το Site URL στο HTTPS domain της εφαρμογής και πρόσθεσε ως Redirect URLs τα `https://ΤΟ-DOMAIN/auth/callback` και `https://ΤΟ-DOMAIN/reset-password` (αντικατάστησε το `ΤΟ-DOMAIN` με το πραγματικό domain).
3. Στο hosting της εφαρμογής όρισε `VITE_SUPABASE_URL` και `VITE_SUPABASE_ANON_KEY` από το production project και ξανακάνε build/deploy. Μην τρέχεις τη δοκιμή σε περιβάλλον που χρησιμοποιεί το τοπικό `.env.local`.
4. Κάνε νέα εγγραφή με πραγματικό inbox και έλεγξε **Authentication → Logs** και τα logs του SMTP provider αν δεν φτάσει το μήνυμα. Έλεγξε επίσης Spam/Junk.

Η σύνδεση χρησιμοποιεί Supabase Auth PKCE. Η συνεδρία αποθηκεύεται στον browser και ανανεώνεται αυτόματα, ώστε να παραμένει συνδεδεμένος ο χρήστης και μετά από ανανέωση/επιστροφή. Ο κωδικός δεν αποθηκεύεται από την εφαρμογή· ο browser μπορεί να τον προτείνει μέσω password manager. Η αποσύνδεση καταργεί τη συνεδρία.

Για billing, συμπλήρωσε τοπικά αντίγραφο του [server template](./supabase/functions/.env.example) ως `supabase/functions/.env.local`, μόνο με test key, webhook signing secret, APP_ORIGIN της τοπικής εφαρμογής και οκτώ sandbox recurring Price IDs σε EUR. Μην βάζεις server keys σε VITE_ μεταβλητές. Στο sandbox Customer Portal επίτρεψε μόνο τα δοκιμαστικά προϊόντα, αλλαγή κάρτας, αλλαγή πακέτου και ακύρωση τέλους περιόδου.

Σε δεύτερο PowerShell άφησε ενεργό το `npx.cmd supabase functions serve billing --env-file supabase/functions/.env.local`. Σε τρίτο, με Stripe CLI ήδη συνδεδεμένο στο sandbox, τρέξε `stripe listen --forward-to http://127.0.0.1:54321/functions/v1/billing`. Το signing secret αυτού του listener ανήκει μόνο στο τοπικό server env. Επιβεβαίωσε το τιμολόγιο στο sandbox Dashboard και τη λήξη πληρωμένης πρόσβασης στη βάση, όχι μόνο την ανακατεύθυνση του browser. Καμία από αυτές τις εντολές δεν κάνει deploy.

Dashboard SaaS για hosts και μικρά ξενοδοχεία, με React, TypeScript, Vite, Tailwind CSS, Lucide React και Recharts.

## Preview

1. Εγκατάστησε Node.js 20+.
2. Από τον φάκελο του project τρέξε `npm install`.
3. Τρέξε `npm run dev` και άνοιξε το URL που εμφανίζει το Vite (συνήθως `http://localhost:5173`).
4. Για production check τρέξε `npm run build` και μετά `npm run preview`.

Το `/demo` παραμένει ξεχωριστή επίδειξη με δεδομένα browser. Το `/app` είναι το ιδιωτικό workspace με Supabase Auth και βάση. Οι πληρωμές Stripe παραμένουν σε λειτουργία δοκιμών και απαιτούν ξεχωριστή ρύθμιση πριν από production.
