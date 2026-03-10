# Insert a document into the RAG agent

## Construct the data payload as a PowerShell hashtable
$body = @{
requestContext = @{
userId = "owner-125"
}
messages = @(
@{
role = "user"
content = 'Ingest this url: https://en.wikipedia.org/wiki/Financial_statement"'
}
)
}

## Execute the POST request
Invoke-RestMethod -Uri "http://localhost:4111/api/agents/rag-agent/generate" `
                  -Method Post `
-ContentType "application/json" `
-Body ($body | ConvertTo-Json -Depth 5)


				
---------------------------------------------------------------------

# Query the RAG agent with a tool calling the "rag-query" tool
$uri = "http://localhost:4112/api/agents/rag-agent/generate"

## Set the request headers
$headers = @{
"Content-Type" = "application/json"
}


## Construct the data payload as a PowerShell hashtable
$body = @{
requestContext = @{
userId = "owner-123"
}
messages = @(
@{
role    = "user"
content = "Search for the ingested financial statement document and include its metadata."
}
)
tools = @(
@{
name  = "rag-query"
input = @{
query = "financial statement"
limit = 5
}
}
)
} | ConvertTo-Json -Depth 10

## Execute the POST request
Invoke-RestMethod -Uri $uri -Method Post -Headers $headers -Body $body



## PDF

$body = @{
requestContext = @{
userId = "owner-124"
}
messages = @(
@{
role = "user"
content = 'Ingest this url: https://file-examples.com/wp-content/storage/2017/10/file-example_PDF_1MB.pdf"'
}
)
}

## Execute the POST request
Invoke-RestMethod -Uri "http://localhost:4112/api/agents/rag-agent/generate" `
                  -Method Post `
-ContentType "application/json" `
-Body ($body | ConvertTo-Json -Depth 5)