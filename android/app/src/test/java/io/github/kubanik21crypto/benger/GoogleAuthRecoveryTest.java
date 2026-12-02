package io.github.kubanik21crypto.benger;
import org.junit.Test;import static org.junit.Assert.*;
public class GoogleAuthRecoveryTest {
 @Test public void initialInstallNeverChoosesAnAccount(){GoogleAuthRecovery r=new GoogleAuthRecovery();assertFalse(r.canRecover(0));assertNull(r.account);}
 @Test public void processAndPhoneRestartCanRestoreOnlyIdentityAndConsent(){GoogleAuthRecovery before=new GoogleAuthRecovery();before.granted("chosen@example.test");GoogleAuthRecovery after=new GoogleAuthRecovery();after.account=before.account;after.allowed=before.allowed;assertTrue(after.canRecover(0));assertEquals("chosen@example.test",after.account);assertFalse(new GoogleAuthSession().connected(0));}
 @Test public void explicitDisconnectAndCancelledSwitchNeverRecover(){for(boolean revoke:new boolean[]{false,true}){GoogleAuthRecovery r=new GoogleAuthRecovery();r.granted("chosen@example.test");r.disable(revoke);assertFalse(r.canRecover(Long.MAX_VALUE));assertEquals(revoke,r.revokePending);}}
 @Test public void consentResolutionBlocksAutomaticRetriesUntilExplicitGrant(){GoogleAuthRecovery r=new GoogleAuthRecovery();r.granted("chosen@example.test");r.failed(100,true);assertFalse(r.canRecover(Long.MAX_VALUE));r.granted("chosen@example.test");assertTrue(r.canRecover(0));}
 @Test public void transportFailuresBackoffAndPersistAcrossRestart(){GoogleAuthRecovery r=new GoogleAuthRecovery();r.granted("chosen@example.test");for(int i=1;i<=16;i++){r.failed(100,false);assertFalse(r.canRecover(100));assertTrue(r.nextAttempt<=1800100);}GoogleAuthRecovery after=new GoogleAuthRecovery();after.account=r.account;after.allowed=r.allowed;after.nextAttempt=r.nextAttempt;assertFalse(after.canRecover(100));assertTrue(after.canRecover(r.nextAttempt));}
 @Test public void savedPolicyHasNoFieldsForCredentials(){for(java.lang.reflect.Field f:GoogleAuthRecovery.class.getDeclaredFields())assertFalse(f.getName().toLowerCase().matches(".*(token|bearer|password|secret).*"));}
}
