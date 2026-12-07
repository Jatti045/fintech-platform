package com.fintechapp.fintech_api.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

@ExtendWith(OutputCaptureExtension.class)
class EmailServiceTest {
  private static final String RECIPIENT = "synthetic-recipient@example.com";
  private static final String BODY = "synthetic-recovery-code";
  private final JavaMailSender sender = mock(JavaMailSender.class);
  private final EmailService service = new EmailService(sender, "synthetic-sender@example.com");

  @Test
  void sendsRecoveryMailWithoutLoggingRecipientOrBody(CapturedOutput output) {
    service.sendEmail(RECIPIENT, "Recovery", BODY);

    ArgumentCaptor<SimpleMailMessage> message = ArgumentCaptor.forClass(SimpleMailMessage.class);
    verify(sender).send(message.capture());
    assertThat(message.getValue().getTo()).containsExactly(RECIPIENT);
    assertThat(message.getValue().getText()).isEqualTo(BODY);
    assertThat(output.getAll()).doesNotContain(RECIPIENT, BODY);
  }

  @Test
  void classifiesDeliveryFailureWithoutLoggingItsDetails(CapturedOutput output) {
    doThrow(new MailSendException("provider rejected " + RECIPIENT + " with " + BODY))
        .when(sender).send(any(SimpleMailMessage.class));

    service.sendEmail(RECIPIENT, "Recovery", BODY);

    assertThat(output.getAll())
        .contains("Mail operation send failed (MailSendException)")
        .doesNotContain(RECIPIENT, BODY);
  }
}
