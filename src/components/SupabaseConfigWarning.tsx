import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertCircle, ExternalLink } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';

export const SupabaseConfigWarning = () => {
  if (isSupabaseConfigured) {
    return null;
  }

  return (
    <Alert variant="destructive" className="m-4 border-2">
      <AlertCircle className="h-4 w-4" />
      <AlertTitle>Supabase Not Configured</AlertTitle>
      <AlertDescription className="mt-2 space-y-2">
        <p>
          Authentication features are disabled because Supabase environment variables are not set.
        </p>
        <div className="bg-destructive/10 p-3 rounded-md font-mono text-xs">
          <p className="font-semibold mb-1">Create a .env file in the bolt-stichmate directory:</p>
          <pre className="whitespace-pre-wrap">
{`VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5yY3Jvc2lvZ3BlY2JuaGRuYmFtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjM2MzUxNTYsImV4cCI6MjA3OTIxMTE1Nn0.hSs9mQhRwikF8mNHMsqneNbBLQsVtI8vyiS9viDDDUA`}
          </pre>
        </div>
        <p className="text-sm">
          Get these values from your{' '}
          <a
            href="https://supabase.com/dashboard"
            target="_blank"
            rel="noopener noreferrer"
            className="underline inline-flex items-center gap-1"
          >
            Supabase Dashboard
            <ExternalLink className="w-3 h-3" />
          </a>
          {' '}→ Settings → API
        </p>
      </AlertDescription>
    </Alert>
  );
};

