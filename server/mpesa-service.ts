import { 
  MPesaTokenResponse, 
  STKPushRequest, 
  STKPushResponse, 
  STKQueryRequest,
  MPesaPaymentData,
  generateTimestamp,
  formatPhoneNumber
} from '@shared/mpesa-types';

class MPesaService {
  private consumerKey: string;
  private consumerSecret: string;
  private businessShortCode: string;
  private passkey: string;
  private baseUrl: string;
  private callbackUrl: string;
  private simulationMode: boolean;

  constructor() {
    this.consumerKey = process.env.MPESA_CONSUMER_KEY || '';
    this.consumerSecret = process.env.MPESA_CONSUMER_SECRET || '';
    this.businessShortCode = process.env.MPESA_BUSINESS_SHORT_CODE || '174379';
    this.passkey = process.env.MPESA_PASS_KEY || 'bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919';
    this.baseUrl = process.env.MPESA_BASE_URL || 'https://sandbox.vodacom.co.tz';
    this.callbackUrl = process.env.MPESA_CALLBACK_URL || `${process.env.VITE_APP_URL}/api/mpesa/callback`;
    this.simulationMode = process.env.NODE_ENV === 'development' && (!this.consumerKey || !this.consumerSecret);
  }

  /**
   * Generate OAuth access token for M-Pesa API
   */
  async generateToken(): Promise<string> {
    try {
      const auth = Buffer.from(`${this.consumerKey}:${this.consumerSecret}`).toString('base64');
      
      const response = await fetch(
        `${this.baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
        {
          headers: {
            Authorization: `Basic ${auth}`,
          },
        }
      );
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data: MPesaTokenResponse = await response.json();
      return data.access_token;
    } catch (error) {
      console.error('M-Pesa token generation failed:', error);
      throw new Error('Failed to generate M-Pesa access token');
    }
  }

  /**
   * Initiate STK Push payment request
   */
  async initiateSTKPush(paymentData: MPesaPaymentData): Promise<STKPushResponse> {
    try {
      // Simulation mode for development/testing
      if (this.simulationMode) {
        console.log('M-Pesa SIMULATION MODE: Simulating STK Push for:', paymentData);
        
        // Simulate a successful STK Push response
        const simulatedResponse: STKPushResponse = {
          MerchantRequestID: `SIM_${Date.now()}_MR`,
          CheckoutRequestID: `SIM_${Date.now()}_CR`,
          ResponseCode: "0",
          ResponseDescription: "Success. Request accepted for processing",
          CustomerMessage: "Check your phone for the payment request."
        };
        
        return simulatedResponse;
      }
      const token = await this.generateToken();
      const timestamp = generateTimestamp();
      const formattedPhone = formatPhoneNumber(paymentData.phoneNumber);
      
      // Generate password
      const password = Buffer.from(
        `${this.businessShortCode}${this.passkey}${timestamp}`
      ).toString('base64');
      
      const payload: STKPushRequest = {
        BusinessShortCode: this.businessShortCode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: "CustomerPayBillOnline",
        Amount: Math.round(paymentData.amount), // M-Pesa requires integer amounts
        PartyA: formattedPhone,
        PartyB: this.businessShortCode,
        PhoneNumber: formattedPhone,
        CallBackURL: this.callbackUrl,
        AccountReference: paymentData.accountReference,
        TransactionDesc: paymentData.description
      };
      
      console.log('M-Pesa STK Push payload:', {
        ...payload,
        Password: '[HIDDEN]'
      });
      
      const response = await fetch(
        `${this.baseUrl}/mpesa/stkpush/v1/processrequest`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(payload)
        }
      );
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`HTTP error! status: ${response.status}, data: ${JSON.stringify(errorData)}`);
      }
      
      const data: STKPushResponse = await response.json();
      return data;
    } catch (error: any) {
      console.error('M-Pesa STK Push failed:', error.message);
      throw new Error(`M-Pesa payment initiation failed: ${error.message}`);
    }
  }

  /**
   * Query STK Push transaction status
   */
  async querySTKPush(checkoutRequestId: string): Promise<any> {
    try {
      // Simulation mode for development/testing
      if (this.simulationMode) {
        console.log('M-Pesa SIMULATION MODE: Simulating query for:', checkoutRequestId);
        
        // Simulate a successful transaction status
        if (checkoutRequestId.startsWith('SIM_')) {
          return {
            ResponseCode: "0",
            ResponseDescription: "Success",
            MerchantRequestID: checkoutRequestId.replace('_CR', '_MR'),
            CheckoutRequestID: checkoutRequestId,
            ResultCode: "0",
            ResultDesc: "The service request is processed successfully."
          };
        }
      }
      const token = await this.generateToken();
      const timestamp = generateTimestamp();
      
      // Generate password
      const password = Buffer.from(
        `${this.businessShortCode}${this.passkey}${timestamp}`
      ).toString('base64');
      
      const payload: STKQueryRequest = {
        BusinessShortCode: this.businessShortCode,
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestId
      };
      
      const response = await fetch(
        `${this.baseUrl}/mpesa/stkpushquery/v1/query`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(payload)
        }
      );
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`HTTP error! status: ${response.status}, data: ${JSON.stringify(errorData)}`);
      }
      
      const data = await response.json();
      return data;
    } catch (error: any) {
      console.error('M-Pesa STK Query failed:', error.message);
      throw new Error(`M-Pesa transaction query failed: ${error.message}`);
    }
  }

  /**
   * Validate phone number for M-Pesa
   */
  validatePhoneNumber(phone: string): boolean {
    const formatted = formatPhoneNumber(phone);
    // Tanzanian mobile numbers: 255+9 digits starting with 7 or 6
    return /^255[76]\d{8}$/.test(formatted);
  }

  /**
   * Simulate M-Pesa callback for development/testing
   */
  simulateCallback(checkoutRequestId: string, amount: number, phoneNumber: string): any {
    if (!this.simulationMode) {
      throw new Error('Simulation mode is not enabled');
    }
    
    console.log('M-Pesa SIMULATION MODE: Simulating callback for:', checkoutRequestId);
    
    // Simulate a successful callback response
    return {
      Body: {
        stkCallback: {
          MerchantRequestID: checkoutRequestId.replace('_CR', '_MR'),
          CheckoutRequestID: checkoutRequestId,
          ResultCode: 0,
          ResultDesc: "The service request is processed successfully.",
          CallbackMetadata: {
            Item: [
              { Name: "Amount", Value: amount },
              { Name: "MpesaReceiptNumber", Value: `SIM${Date.now()}` },
              { Name: "TransactionDate", Value: parseInt((Date.now() / 1000).toString()) },
              { Name: "PhoneNumber", Value: phoneNumber }
            ]
          }
        }
      }
    };
  }

  /**
   * Calculate M-Pesa transaction fees (for display purposes)
   */
  calculateTransactionFee(amount: number): number {
    // M-Pesa transaction fees for Tanzania (approximate - check current rates)
    if (amount <= 100) return 0;
    if (amount <= 500) return 10;
    if (amount <= 1000) return 15;
    if (amount <= 2500) return 20;
    if (amount <= 5000) return 25;
    if (amount <= 10000) return 30;
    if (amount <= 20000) return 35;
    if (amount <= 35000) return 40;
    if (amount <= 50000) return 45;
    return 50; // Maximum fee
  }
}

export default new MPesaService();