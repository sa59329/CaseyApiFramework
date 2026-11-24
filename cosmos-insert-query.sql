-- Cosmos DB SQL Query to Insert PUC00001-SID00001 Test Case
-- Note: This is a JavaScript/JSON-based query for Cosmos DB

-- Option 1: Using Azure Cosmos DB Data Explorer or SDK

-- For JavaScript/Node.js SDK:
/*
const container = database.container("your-container-name");

const document = {
  id: "001-PUC00001-SID00001",
  correlationId: "YOUR-UUID-HERE",
  reportId: "5528",
  storeLocationId: "6403",
  posJournal: {
    version: "3.4",
    release: "Item334",
    transmissionHeader: {
      storeLocationID: "6403",
      vendorName: "Gilbarco-VeederRoot",
      vendorModelVersion: "39335631-303c-4e22-9c4a-206bb808c21f",
      organizationID: "Caseys"
    },
    journalReport: {
      journalHeader: {
        reportSequenceNumber: 5528,
        businessDate: "0001-01-01",
        primaryReportPeriod: {
          value: "2024-03-24",
          interval: "Day"
        },
        secondaryReportPeriod: {
          value: "2100-01-01",
          interval: "Day"
        },
        beginDateTime: "2024-03-24T00:00:26-05:00",
        endDateTime: "2100-01-01T00:00:00-06:00"
      },
      journalEvents: [
        {
          saleEvent: {
            transactionID: "3178",
            eventStartDateTime: "2024-03-24T08:38:37-05:00",
            eventEndDateTime: "2024-03-24T08:38:37-05:00",
            businessDate: "2024-03-24",
            outsideSalesFlag: true,
            receiptDate: "2024-03-24",
            receiptTime: "08:38:37",
            offlineFlag: false,
            suspendFlag: false,
            transactionDetailGroup: [
              {
                transactionLineSequenceNumber: 0,
                transactionLineStatus: {
                  status: "normal"
                },
                fuelLine: {
                  merchandiseCode: {
                    value: "1024"
                  },
                  description: "Regular",
                  actualSalesPrice: {
                    value: "3.989",
                    currency: "USD"
                  },
                  regularSellPrice: {
                    value: "3.989",
                    currency: "USD"
                  },
                  salesQuantity: {
                    value: "23.076",
                    uom: "EA"
                  },
                  salesAmount: {
                    value: "92.05",
                    currency: "USD"
                  },
                  fuelPositionID: 4,
                  priceTierCode: "1",
                  fuelGradeID: {
                    value: "001"
                  },
                  nacsCode: "042",
                  itemCode: {
                    posCodeFormat: {
                      format: "plu"
                    },
                    posCode: "999201401",
                    posCodeModifier: {
                      value: "0"
                    }
                  }
                }
              },
              {
                transactionLineSequenceNumber: 1,
                transactionLineStatus: {
                  status: "normal"
                },
                transactionTax: {
                  taxLevelID: "99",
                  taxableSalesAmount: {
                    value: "92.05",
                    currency: "USD"
                  },
                  taxCollectedAmount: {
                    value: "0",
                    currency: "USD"
                  }
                }
              },
              {
                transactionLineSequenceNumber: 2,
                transactionLineStatus: {
                  status: "normal"
                },
                tenderInfo: {
                  tender: {
                    tenderCode: "outsideCredit",
                    tenderSubCode: "generic",
                    tenderType: "Card",
                    tenderName: "American Express"
                  },
                  tenderAmount: {
                    value: "92.05",
                    currency: "USD"
                  },
                  changeFlag: false,
                  accountInfo: {
                    accountId: "XXXXXXXXXXX3003",
                    accountName: "Am Express",
                    accountFirstName: "",
                    accountMiddleName: "",
                    accountLastName: ""
                  },
                  authorization: {
                    authorizationResponseCode: "889597",
                    approvalReferenceCode: "045496",
                    providerID: "Am Express",
                    authorizationDate: "2024-03-24",
                    authorizationTime: "08:35:50",
                    authorizedChargeAmount: {
                      value: "92.05",
                      currency: "USD"
                    }
                  }
                }
              }
            ]
          }
        }
      ]
    }
  }
};

await container.items.create(document);
*/

-- Option 2: Direct SQL-like Query for Azure Cosmos DB Data Explorer

SELECT * INTO c
FROM (
  SELECT {
    "id": "001-PUC00001-SID00001",
    "correlationId": "replace-with-uuid",
    "reportId": "5528",
    "storeLocationId": "6403",
    "posJournal": {
      "version": "3.4",
      "release": "Item334",
      "transmissionHeader": {
        "storeLocationID": "6403",
        "vendorName": "Gilbarco-VeederRoot",
        "vendorModelVersion": "39335631-303c-4e22-9c4a-206bb808c21f",
        "organizationID": "Caseys"
      },
      "journalReport": {
        "journalHeader": {
          "reportSequenceNumber": 5528,
          "businessDate": "0001-01-01",
          "primaryReportPeriod": {
            "value": "2024-03-24",
            "interval": "Day"
          },
          "secondaryReportPeriod": {
            "value": "2100-01-01",
            "interval": "Day"
          },
          "beginDateTime": "2024-03-24T00:00:26-05:00",
          "endDateTime": "2100-01-01T00:00:00-06:00"
        },
        "journalEvents": [
          {
            "saleEvent": {
              "transactionID": "3178",
              "eventStartDateTime": "2024-03-24T08:38:37-05:00",
              "eventEndDateTime": "2024-03-24T08:38:37-05:00",
              "businessDate": "2024-03-24",
              "outsideSalesFlag": true,
              "receiptDate": "2024-03-24",
              "receiptTime": "08:38:37",
              "offlineFlag": false,
              "suspendFlag": false,
              "transactionDetailGroup": [
                {
                  "transactionLineSequenceNumber": 0,
                  "transactionLineStatus": {
                    "status": "normal"
                  },
                  "fuelLine": {
                    "merchandiseCode": {"value": "1024"},
                    "description": "Regular",
                    "actualSalesPrice": {"value": "3.989", "currency": "USD"},
                    "regularSellPrice": {"value": "3.989", "currency": "USD"},
                    "salesQuantity": {"value": "23.076", "uom": "EA"},
                    "salesAmount": {"value": "92.05", "currency": "USD"},
                    "fuelPositionID": 4,
                    "priceTierCode": "1",
                    "fuelGradeID": {"value": "001"},
                    "nacsCode": "042",
                    "itemCode": {
                      "posCodeFormat": {"format": "plu"},
                      "posCode": "999201401",
                      "posCodeModifier": {"value": "0"}
                    }
                  }
                }
              ]
            }
          }
        ]
      }
    }
  }
);

-- Option 3: Using Azure Cosmos DB Explorer - Use Raw JSON and Import
-- 1. Go to Azure Portal -> Cosmos DB Account -> Data Explorer
-- 2. Select your container
-- 3. Click "Items"
-- 4. Click "New Item"
-- 5. Paste the JSON document below
-- 6. Click "Save"

-- JSON Document for Direct Import:
{
  "id": "001-PUC00001-SID00001",
  "correlationId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "reportId": "5528",
  "storeLocationId": "6403",
  "posJournal": {
    "version": "3.4",
    "release": "Item334",
    "transmissionHeader": {
      "storeLocationID": "6403",
      "vendorName": "Gilbarco-VeederRoot",
      "vendorModelVersion": "39335631-303c-4e22-9c4a-206bb808c21f",
      "organizationID": "Caseys"
    },
    "journalReport": {
      "journalHeader": {
        "reportSequenceNumber": 5528,
        "businessDate": "0001-01-01",
        "primaryReportPeriod": {
          "value": "2024-03-24",
          "interval": "Day"
        },
        "secondaryReportPeriod": {
          "value": "2100-01-01",
          "interval": "Day"
        },
        "beginDateTime": "2024-03-24T00:00:26-05:00",
        "endDateTime": "2100-01-01T00:00:00-06:00"
      },
      "journalEvents": [
        {
          "saleEvent": {
            "transactionID": "3178",
            "eventStartDateTime": "2024-03-24T08:38:37-05:00",
            "eventEndDateTime": "2024-03-24T08:38:37-05:00",
            "businessDate": "2024-03-24",
            "outsideSalesFlag": true,
            "receiptDate": "2024-03-24",
            "receiptTime": "08:38:37",
            "offlineFlag": false,
            "suspendFlag": false,
            "transactionDetailGroup": [
              {
                "transactionLineSequenceNumber": 0,
                "transactionLineStatus": {
                  "status": "normal"
                },
                "fuelLine": {
                  "merchandiseCode": {
                    "value": "1024"
                  },
                  "description": "Regular",
                  "actualSalesPrice": {
                    "value": "3.989",
                    "currency": "USD"
                  },
                  "regularSellPrice": {
                    "value": "3.989",
                    "currency": "USD"
                  },
                  "salesQuantity": {
                    "value": "23.076",
                    "uom": "EA"
                  },
                  "salesAmount": {
                    "value": "92.05",
                    "currency": "USD"
                  },
                  "fuelPositionID": 4,
                  "priceTierCode": "1",
                  "fuelGradeID": {
                    "value": "001"
                  },
                  "nacsCode": "042",
                  "itemCode": {
                    "posCodeFormat": {
                      "format": "plu"
                    },
                    "posCode": "999201401",
                    "posCodeModifier": {
                      "value": "0"
                    }
                  }
                }
              },
              {
                "transactionLineSequenceNumber": 1,
                "transactionLineStatus": {
                  "status": "normal"
                },
                "transactionTax": {
                  "taxLevelID": "99",
                  "taxableSalesAmount": {
                    "value": "92.05",
                    "currency": "USD"
                  },
                  "taxCollectedAmount": {
                    "value": "0",
                    "currency": "USD"
                  }
                }
              },
              {
                "transactionLineSequenceNumber": 2,
                "transactionLineStatus": {
                  "status": "normal"
                },
                "tenderInfo": {
                  "tender": {
                    "tenderCode": "outsideCredit",
                    "tenderSubCode": "generic",
                    "tenderType": "Card",
                    "tenderName": "American Express"
                  },
                  "tenderAmount": {
                    "value": "92.05",
                    "currency": "USD"
                  },
                  "changeFlag": false,
                  "accountInfo": {
                    "accountId": "XXXXXXXXXXX3003",
                    "accountName": "Am Express",
                    "accountFirstName": "",
                    "accountMiddleName": "",
                    "accountLastName": ""
                  },
                  "authorization": {
                    "authorizationResponseCode": "889597",
                    "approvalReferenceCode": "045496",
                    "providerID": "Am Express",
                    "authorizationDate": "2024-03-24",
                    "authorizationTime": "08:35:50",
                    "authorizedChargeAmount": {
                      "value": "92.05",
                      "currency": "USD"
                    }
                  }
                }
              }
            ]
          }
        }
      ]
    }
  }
}

-- USAGE NOTES:
-- 1. Replace "correlationId" with a unique UUID (e.g., using NEWID() or UUID generator)
-- 2. Replace "your-container-name" with your actual Cosmos DB container name
-- 3. Ensure partition key is set correctly (likely storeLocationId or correlationId)
-- 4. The id field must be unique within the container
-- 5. Use the Node.js SDK example if inserting programmatically
-- 6. Use the JSON import method if using Azure Portal Data Explorer

-- Optional: Query to verify insertion
SELECT * FROM c WHERE c.storeLocationId = "6403"

-- Query to find by correlationId
SELECT * FROM c WHERE c.correlationId = "replace-with-uuid"
