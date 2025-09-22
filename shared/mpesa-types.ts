// M-Pesa integration types for TickPay

export interface MPesaTokenResponse {
  access_token: string;
  expires_in: string;
}

export interface STKPushRequest {
  BusinessShortCode: string;
  Password: string;
  Timestamp: string;
  TransactionType: "CustomerPayBillOnline";
  Amount: number;
  PartyA: string;
  PartyB: string;
  PhoneNumber: string;
  CallBackURL: string;
  AccountReference: string;
  TransactionDesc: string;
}

export interface STKPushResponse {
  MerchantRequestID: string;
  CheckoutRequestID: string;
  ResponseCode: string;
  ResponseDescription: string;
  CustomerMessage: string;
}

export interface STKQueryRequest {
  BusinessShortCode: string;
  Password: string;
  Timestamp: string;
  CheckoutRequestID: string;
}

export interface CallbackResponse {
  Body: {
    stkCallback: {
      MerchantRequestID: string;
      CheckoutRequestID: string;
      ResultCode: number;
      ResultDesc: string;
      CallbackMetadata?: {
        Item: Array<{
          Name: string;
          Value: string | number;
        }>;
      };
    };
  };
}

export interface MPesaPaymentData {
  amount: number;
  phoneNumber: string;
  accountReference: string;
  description: string;
  orderId: string;
}

export interface MPesaTransactionData {
  merchantRequestId: string;
  checkoutRequestId: string;
  amount: number | string;
  mpesaReceiptNumber: string;
  transactionDate: number | string;
  phoneNumber: string;
}

// Utility function to generate timestamp
export const generateTimestamp = (): string => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  
  return `${year}${month}${day}${hours}${minutes}${seconds}`;
};

// Utility function to format phone number for M-Pesa Tanzania
export const formatPhoneNumber = (phone: string): string => {
  // Remove any non-digit characters
  let cleaned = phone.replace(/\D/g, '');
  
  // Handle different formats for Tanzania (+255)
  if (cleaned.startsWith('0')) {
    // Convert 0712345678 to 255712345678
    cleaned = '255' + cleaned.substring(1);
  } else if (cleaned.startsWith('255')) {
    // Already in correct format
    return cleaned;
  } else if (cleaned.startsWith('7') || cleaned.startsWith('6')) {
    // Convert 712345678 or 612345678 to 255712345678 or 255612345678
    cleaned = '255' + cleaned;
  }
  
  return cleaned;
};