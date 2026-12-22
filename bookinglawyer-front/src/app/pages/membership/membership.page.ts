import { DatePipe } from "@angular/common";
import { Component, inject } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { errorMessage } from "../../services/api.service";
import type { Membership } from "../../services/dossier.service";
import { SessionService } from "../../services/session.service";

@Component({
  imports: [DatePipe, FormsModule, RouterLink],
  templateUrl: "./membership.page.html",
  styleUrl: "./membership.page.css",
})
export class MembershipPage {
  private readonly session = inject(SessionService);
  readonly methods = [
    { value: "bank_transfer", label: "Virement bancaire" },
    { value: "paypal", label: "PayPal" },
    { value: "cryptocurrency", label: "Crypto via CoinPayments" },
  ];
  method = "";
  membership: Membership | null = null;
  loading = true;
  busy = false;
  error = "";
  emailWarning = "";
  adminWarning = "";
  justActivated = false;
  loadFailed = false;
  private refresh?: ReturnType<typeof setInterval>;

  ngOnDestroy() {
    clearInterval(this.refresh);
  }

  async ngOnInit() {
    this.refresh = setInterval(() => {
      if (this.membership?.status === "pending_payment" && !this.busy && !this.loading && !this.loadFailed) {
        void this.load(true);
      }
    }, 15000);
    await this.load();
  }

  async load(background = false) {
    this.loading = !background;
    this.loadFailed = false;
    this.error = "";
    try {
      this.membership = await this.session.request<Membership | null>("/memberships");
    } catch (error) {
      this.error = errorMessage(error);
      this.loadFailed = true;
    } finally {
      this.loading = false;
    }
  }


  async cancelPayPal() {
    if (this.busy || !this.membership?.id) return;
    this.busy = true;
    try {
      await this.session.request('/memberships/paypal/' + this.membership.id + '/cancel', 'POST', {});
      await this.load();
    } catch (error) {
      this.error = errorMessage(error);
    } finally {
      this.busy = false;
    }
  }

  async save() {
    if (!this.method || this.busy || this.membership?.status === "active") return;
    this.busy = true;
    this.error = "";
    this.emailWarning = "";
    this.adminWarning = "";
    try {
      const result = await this.session.request<{
        url?: string;
        membership: Membership;
        proformaSent: boolean;
        confirmationSent: boolean;
        adminNotified: boolean;
      }>("/memberships", "POST", { method: this.method });
      this.membership = { ...result.membership, method: this.method };
      if (result.url) {
        window.location.assign(result.url);
        return;
      }
      this.justActivated = result.membership.status === "active";
      if (!result.proformaSent || !result.confirmationSent) {
        this.emailWarning = "La cotisation est active. Un e-mail relatif à cette cotisation n’a pas pu être envoyé.";
      }
      if (!result.adminNotified) {
        this.adminWarning = "La notification à l’administration n’a pas pu être envoyée.";
      }
    } catch (error) {
      const message = errorMessage(error);
      try {
        const current = await this.session.request<Membership | null>("/memberships");
        if (current?.status === "active") {
          this.membership = current;
          this.emailWarning = "Votre cotisation est active. Vérifiez votre boîte e-mail pour retrouver la facture et la confirmation.";
        } else {
          this.error = message;
        }
      } catch {
        this.error = message;
      }
    } finally {
      this.busy = false;
    }
  }

  async payWithStripe() {
    if (!this.method || this.busy || this.membership?.status === "active") return;
    this.busy = true;
    this.error = "";
    
    try {
      const { url } = await this.session.request<{ url: string | null }>("/memberships/checkout", "POST", {},);
      
      if(!url){
        this.error = "Impossible d'ouvrir la page de paiement.";
        return;
      }

      window.location.assign(url);
    } catch (error) {
      this.error = errorMessage(error);
    } finally {
      this.busy = false;
    }
  }
}
