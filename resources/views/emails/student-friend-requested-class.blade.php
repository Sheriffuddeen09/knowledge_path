<!DOCTYPE html>
<html>
<head>
    <title>Friend Request</title>
</head>
<body>

    <h2>Hello {{ $requestModel->student->first_name }},</h2>
    <p>
        {{ $requestModel->student->first_name }} {{ $requestModel->student->last_name }} have send you Friend request 
.
    </p>
    <p>Please Review and Respond to the request.</p>
    <p>Thank you,<br>An-Nuvia</p>
</body>
</html>
