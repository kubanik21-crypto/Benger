package io.github.kubanik21crypto.benger;

/** Durable consent/account policy only. Never accepts or stores OAuth credentials. */
final class GoogleAuthRecovery {
    String account;
    boolean allowed, interaction, revokePending;
    int failures;
    long nextAttempt;
    boolean canRecover(long now) { return allowed && account!=null && !interaction && !revokePending && now>=nextAttempt; }
    void granted(String name) { account=name; allowed=true; interaction=false; revokePending=false; failures=0; nextAttempt=0; }
    void disable(boolean revoke) { allowed=false; interaction=false; revokePending=revoke && account!=null; failures=0; nextAttempt=0; }
    void attempt(long now) { nextAttempt=now+60000; }
    void failed(long now,boolean needsInteraction) { interaction=needsInteraction; failures=Math.min(16,failures+1);nextAttempt=now+Math.min(1800000L,60000L*(1L<<Math.min(5,failures-1))); }
}
